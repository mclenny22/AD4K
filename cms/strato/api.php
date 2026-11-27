<?php
declare(strict_types=1);
// STRATO Starter runs PHP for web requests. Dispatch only the CMS API
// through the existing Python handler, leaving static files to Apache.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (!preg_match('~^/api/[a-zA-Z0-9/-]+$~D', $path)) {
    http_response_code(404);
    exit;
}
if (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off') {
    http_response_code(403);
    exit;
}
$length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($length > 20 * 1024 * 1024) {
    http_response_code(413);
    exit;
}
$input = fopen('php://input', 'rb');
$contentType = $_SERVER['CONTENT_TYPE'] ?? null;
// Some STRATO PHP configurations consume multipart POST bodies before
// executing this script. Forward the parsed fields and original file bytes.
if (isset($_FILES['image'])) {
    $file = $_FILES['image'];
    if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        http_response_code(400);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Datei-Upload fehlgeschlagen']);
        exit;
    }
    $boundary = 'ad4k-'.bin2hex(random_bytes(24));
    $input = fopen('php://temp', 'w+b');
    foreach ($_POST as $name => $value) {
        if (is_string($value) && preg_match('/^[a-z_]+$/D', $name)) {
            fwrite($input, "--$boundary\r\nContent-Disposition: form-data; name=\"$name\"\r\n\r\n$value\r\n");
        }
    }
    $filename = preg_replace('/[[:cntrl:]"\\\\]/', '_', basename($file['name']));
    $mime = preg_match('~^(image|video)/[a-z0-9.+-]+$~Di', $file['type']) ? $file['type'] : 'application/octet-stream';
    fwrite($input, "--$boundary\r\nContent-Disposition: form-data; name=\"image\"; filename=\"$filename\"\r\nContent-Type: $mime\r\n\r\n");
    stream_copy_to_stream(fopen($file['tmp_name'], 'rb'), $input);
    fwrite($input, "\r\n--$boundary--\r\n");
    $length = ftell($input);
    rewind($input);
    $contentType = 'multipart/form-data; boundary='.$boundary;
}
$context = [
    'path' => $path,
    'method' => $_SERVER['REQUEST_METHOD'],
    'headers' => (object) array_filter([
        'Content-Type' => $contentType,
        'Content-Length' => (string) $length,
        'Cookie' => $_SERVER['HTTP_COOKIE'] ?? null,
        'Origin' => $_SERVER['HTTP_ORIGIN'] ?? null
    ], static fn($value) => $value !== null)
];
$process = proc_open(['/usr/bin/python3', __DIR__.'/private/dispatch.py'], [
    0 => ['pipe','r'], 1 => ['pipe','w'], 2 => ['pipe','w']
], $pipes, __DIR__);
if (!is_resource($process)) {
    http_response_code(503);
    exit;
}
fwrite($pipes[0], json_encode($context, JSON_THROW_ON_ERROR)."\n");
stream_copy_to_stream($input, $pipes[0]);
fclose($input);
fclose($pipes[0]);
$response = json_decode((string) fgets($pipes[1]), true);
if (!is_array($response) || !isset($response['status'], $response['headers'])) {
    http_response_code(503);
} else {
    http_response_code($response['status']);
    foreach ($response['headers'] as [$name, $value]) {
        header($name.': '.$value);
    }
    fpassthru($pipes[1]);
}
fclose($pipes[1]);
if (stream_get_contents($pipes[2]) !== '') {
    error_log('AD4K CMS request failed.');
}
fclose($pipes[2]);
proc_close($process);
