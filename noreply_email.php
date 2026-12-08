<?php
// =========================================================================
// PUPili Foods — noreply_email.php
// Dedicated No-Reply Email Delivery Service for 6-Digit Verification Codes.
// Supports Authenticated SMTP (TLS/SSL) using server-side environment variables.
// =========================================================================

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'noreply_email.php') {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'reason' => 'Direct access is not permitted.']);
    exit;
}

/**
 * Sends a 6-digit password reset verification email to a registered user.
 *
 * @param string $recipientEmail
 * @param string $recipientName
 * @param string $roleLabel      ('Student / User', 'Staff', or 'Admin')
 * @param string $sixDigitCode   6-digit verification code
 * @param int    $expiryMinutes  Expiration window in minutes (default 5)
 * @return array                 ['ok' => bool, 'error' => string|null]
 */
function sendPasswordResetVerificationEmail(
    string $recipientEmail,
    string $recipientName,
    string $roleLabel,
    string $sixDigitCode,
    int $expiryMinutes = 5
): array {
    $smtpHost = trim((string)(getenv('SMTP_HOST') ?: ''));
    $smtpPort = (int)(getenv('SMTP_PORT') ?: 587);
    $smtpUser = trim((string)(getenv('SMTP_USER') ?: ''));
    $smtpPass = (string)(getenv('SMTP_PASS') ?: '');
    $smtpEncryption = strtolower(trim((string)(getenv('SMTP_ENCRYPTION') ?: 'tls'))); // 'tls' or 'ssl'
    $fromEmail = trim((string)(getenv('NO_REPLY_EMAIL') ?: $smtpUser));
    $fromName = trim((string)(getenv('NO_REPLY_NAME') ?: 'PUPili Foods No-Reply'));

    if ($smtpHost === '' || $smtpUser === '' || $smtpPass === '' || $fromEmail === '') {
        return [
            'ok' => false,
            'error' => 'Email service is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and NO_REPLY_EMAIL in .env.local.'
        ];
    }

    $safeName = htmlspecialchars($recipientName ?: 'PUPian', ENT_QUOTES, 'UTF-8');
    $safeRole = htmlspecialchars($roleLabel, ENT_QUOTES, 'UTF-8');
    $safeCode = htmlspecialchars($sixDigitCode, ENT_QUOTES, 'UTF-8');
    $subject = 'Password Reset Verification Code - PUPili Foods';

    $htmlBody = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Password Reset Verification Code</title>
</head>
<body style="margin:0;padding:24px;background-color:#f4f4f4;font-family:'Segoe UI',Arial,sans-serif;color:#222222;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #dcdcdc;border-radius:6px;overflow:hidden;">
    <tr>
      <td style="background-color:#800000;color:#ffffff;padding:20px 24px;text-align:center;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">PUPili Foods Online Services</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#f5d6d6;">{$safeRole} Module &middot; Security Verification</p>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 24px;">
        <p style="margin:0 0 14px;font-size:15px;">Hi <strong>{$safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.55;color:#444444;">
          We received a request to reset the password for your <strong>{$safeRole}</strong> account on PUPili Foods.
          Enter the six-digit verification code below to continue:
        </p>
        <div style="margin:24px 0;padding:18px;background-color:#f8f9fa;border:1px dashed #800000;border-radius:6px;text-align:center;">
          <span style="font-size:32px;font-weight:700;letter-spacing:10px;color:#800000;font-family:Consolas,monospace;">{$safeCode}</span>
        </div>
        <p style="margin:0 0 14px;font-size:13px;color:#555555;">
          <strong>Expiration Notice:</strong> This verification code will expire in <strong>{$expiryMinutes} minutes</strong> and can only be used once.
        </p>
        <p style="margin:0;font-size:13px;color:#777777;line-height:1.5;">
          If you did not request a password reset, please ignore this email. Your account remains secure and no changes have been made.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#eeeeee;padding:14px 24px;text-align:center;font-size:12px;color:#666666;">
        This is an automated message from an unmonitored no-reply address ({$fromEmail}). Please do not reply.
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

    return sendSmtpMail(
        $smtpHost,
        $smtpPort,
        $smtpUser,
        $smtpPass,
        $smtpEncryption,
        $fromEmail,
        $fromName,
        $recipientEmail,
        $subject,
        $htmlBody
    );
}

/**
 * Native RFC-5321 / STARTTLS SMTP client so no third-party Composer binary is required.
 */
function sendSmtpMail(
    string $host,
    int $port,
    string $username,
    string $password,
    string $encryption,
    string $fromEmail,
    string $fromName,
    string $toEmail,
    string $subject,
    string $htmlBody
): array {
    $remote = ($encryption === 'ssl' ? "ssl://{$host}:{$port}" : "tcp://{$host}:{$port}");
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => false,
            'verify_peer_name' => false,
            'allow_self_signed' => true
        ]
    ]);

    $fp = @stream_socket_client($remote, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $context);
    if (!$fp) {
        return ['ok' => false, 'error' => "Could not connect to SMTP server ({$host}:{$port})."];
    }
    stream_set_timeout($fp, 12);

    $readResponse = function () use ($fp): string {
        $data = '';
        while ($str = fgets($fp, 515)) {
            $data .= $str;
            if ( isset($str[3]) && $str[3] === ' ' ) break;
        }
        return $data;
    };

    $sendCommand = function (string $cmd, array $expectedCodes) use ($fp, $readResponse): array {
        fwrite($fp, $cmd . "\r\n");
        $resp = $readResponse();
        $code = (int)substr($resp, 0, 3);
        return ['ok' => in_array($code, $expectedCodes, true), 'code' => $code, 'resp' => trim($resp)];
    };

    $greeting = $readResponse();
    if ((int)substr($greeting, 0, 3) !== 220) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP server did not respond with a valid greeting.'];
    }

    $ehlo = $sendCommand('EHLO localhost', [250]);
    if (!$ehlo['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP EHLO handshake failed.'];
    }

    if ($encryption === 'tls') {
        $starttls = $sendCommand('STARTTLS', [220]);
        if (!$starttls['ok']) {
            fclose($fp);
            return ['ok' => false, 'error' => 'SMTP STARTTLS negotiation failed.'];
        }
        if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
            fclose($fp);
            return ['ok' => false, 'error' => 'Failed to enable TLS encryption on SMTP socket.'];
        }
        $ehlo = $sendCommand('EHLO localhost', [250]);
        if (!$ehlo['ok']) {
            fclose($fp);
            return ['ok' => false, 'error' => 'SMTP EHLO after STARTTLS failed.'];
        }
    }

    $auth = $sendCommand('AUTH LOGIN', [334]);
    if (!$auth['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP AUTH LOGIN not accepted by server.'];
    }

    $userStep = $sendCommand(base64_encode($username), [334]);
    if (!$userStep['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP username rejected.'];
    }

    $passStep = $sendCommand(base64_encode($password), [235]);
    if (!$passStep['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP authentication failed. Check SMTP_USER and SMTP_PASS.'];
    }

    $mailFrom = $sendCommand("MAIL FROM:<{$fromEmail}>", [250]);
    if (!$mailFrom['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP MAIL FROM command rejected.'];
    }

    $rcptTo = $sendCommand("RCPT TO:<{$toEmail}>", [250, 251]);
    if (!$rcptTo['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'Recipient email address rejected by SMTP server.'];
    }

    $dataCmd = $sendCommand('DATA', [354]);
    if (!$dataCmd['ok']) {
        fclose($fp);
        return ['ok' => false, 'error' => 'SMTP DATA command rejected.'];
    }

    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $encodedFromName = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
    $headers = [
        'Date: ' . date('r'),
        "From: {$encodedFromName} <{$fromEmail}>",
        "To: <{$toEmail}>",
        "Subject: {$encodedSubject}",
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64'
    ];

    $message = implode("\r\n", $headers) . "\r\n\r\n" . chunk_split(base64_encode($htmlBody)) . "\r\n.";
    $endData = $sendCommand($message, [250]);
    $sendCommand('QUIT', [221, 250]);
    fclose($fp);

    if (!$endData['ok']) {
        return ['ok' => false, 'error' => 'SMTP server failed to queue the email message.'];
    }

    return ['ok' => true, 'error' => null];
}