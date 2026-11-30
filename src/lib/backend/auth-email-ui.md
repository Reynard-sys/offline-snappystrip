# SnappyStrip Auth Email UI

These templates use the same visual layout as `src/lib/backend/email.ts`: pink striped page background, 352px shell, header artwork, cream body, 8px rounded panels, Quicksand body text, and Happy School button text.

They are written for Supabase Auth email templates. Supabase provides `{{ .ConfirmationURL }}` for confirmation and recovery links, so each primary button uses that variable.

## Reset Password Email

Subject:

```text
Reset your SnappyStrip password
```

HTML:

```html
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>Reset your SnappyStrip password</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@400;700&display=swap');
        @font-face {
            font-family:'Happy School';
            font-style:normal;
            font-weight:400;
            src:url('https://www.snappystrip.app/fonts/HappySchool.ttf') format('truetype');
        }
        html, body, table, td, p, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
        table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
        img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
        @media only screen and (max-width:411px) {
            .email-shell { width:85.44% !important; }
            .email-body { padding-left:6.82% !important; padding-right:6.82% !important; }
        }
    </style>
</head>
<body style="margin:0;padding:0;background:#fbe6ee;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Reset your SnappyStrip password.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background-color:#fbe6ee;background-image:repeating-linear-gradient(90deg,#f9dde5 0,#f9dde5 33px,#fbe6ee 33px,#fbe6ee 49px);">
        <tr>
            <td align="center" style="padding:32px 0;">
                <table role="presentation" width="352" cellspacing="0" cellpadding="0" border="0" class="email-shell" style="width:352px;max-width:352px;border-collapse:separate;">
                    <tr>
                        <td>
                            <img src="https://www.snappystrip.app/ui/email-asset.png" alt="" width="352" style="display:block;width:100%;height:auto;margin:0;">
                        </td>
                    </tr>
                    <tr>
                        <td align="center" bgcolor="#fdfdf5" class="email-body" style="padding:35px 24px 44px;background:#fdfdf5;border-radius:0 0 8px 8px;">
                            <h1 style="margin:0;color:#3d568f;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:24px;font-weight:400;line-height:32px;">Reset your password</h1>
                            <p style="margin:28px 0 24px;color:#7a5365;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:14px;font-weight:700;line-height:20px;text-align:center;">Need a fresh password?<br>Tap below and we&apos;ll help you get back to your strips.</p>

                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                                <tr>
                                    <td height="221" valign="top" align="center" style="height:221px;padding:34px 23px 0;border:1px solid #3d3538;border-radius:8px;text-align:center;">
                                        <p style="margin:0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:16px;font-weight:700;line-height:20px;">Your reset link is ready.</p>
                                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">This secure link opens SnappyStrip<br>so you can choose a new password.</p>
                                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:12px;border-collapse:separate;">
                                            <tr>
                                                <td height="40" align="center" bgcolor="#3d568f" style="height:40px;background:#3d568f;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                                    <a href="{{ .ConfirmationURL }}" target="_blank" rel="noreferrer noopener" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Reset Password</a>
                                                </td>
                                            </tr>
                                        </table>
                                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">
                                            Not working? <a href="{{ .ConfirmationURL }}" target="_blank" rel="noreferrer noopener" style="color:#3d3538;text-decoration:underline;">Open reset link</a>
                                        </p>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                                <tr>
                                    <td height="72" valign="middle" bgcolor="#ffffff" style="height:72px;padding:0 13px;background:#ffffff;border:1px solid #3d3538;border-radius:8px;">
                                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                                            <tr>
                                                <td width="30" valign="middle" style="width:30px;color:#3d568f;font-family:Arial,sans-serif;font-size:24px;line-height:24px;">&#9432;</td>
                                                <td valign="middle" style="color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:left;">
                                                    If you did not request this reset,<br>you can safely ignore this email.<br>Your password will stay the same.
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0 0 24px;color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:center;">Want to head back instead?</p>
                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto;border-collapse:separate;">
                                <tr>
                                    <td height="40" align="center" bgcolor="#fabac8" style="height:40px;background:#fabac8;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                        <a href="https://www.snappystrip.app/" target="_blank" rel="noreferrer noopener" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Visit SnappyStrip</a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
```

## Confirm Email Address

Subject:

```text
Confirm your SnappyStrip email
```

HTML:

```html
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>Confirm your SnappyStrip email</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@400;700&display=swap');
        @font-face {
            font-family:'Happy School';
            font-style:normal;
            font-weight:400;
            src:url('https://www.snappystrip.app/fonts/HappySchool.ttf') format('truetype');
        }
        html, body, table, td, p, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
        table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
        img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
        @media only screen and (max-width:411px) {
            .email-shell { width:85.44% !important; }
            .email-body { padding-left:6.82% !important; padding-right:6.82% !important; }
        }
    </style>
</head>
<body style="margin:0;padding:0;background:#fbe6ee;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Confirm your SnappyStrip email address.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background-color:#fbe6ee;background-image:repeating-linear-gradient(90deg,#f9dde5 0,#f9dde5 33px,#fbe6ee 33px,#fbe6ee 49px);">
        <tr>
            <td align="center" style="padding:32px 0;">
                <table role="presentation" width="352" cellspacing="0" cellpadding="0" border="0" class="email-shell" style="width:352px;max-width:352px;border-collapse:separate;">
                    <tr>
                        <td>
                            <img src="https://www.snappystrip.app/ui/email-asset.png" alt="" width="352" style="display:block;width:100%;height:auto;margin:0;">
                        </td>
                    </tr>
                    <tr>
                        <td align="center" bgcolor="#fdfdf5" class="email-body" style="padding:35px 24px 44px;background:#fdfdf5;border-radius:0 0 8px 8px;">
                            <h1 style="margin:0;color:#3d568f;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:24px;font-weight:400;line-height:32px;">Confirm your email</h1>
                            <p style="margin:28px 0 24px;color:#7a5365;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:14px;font-weight:700;line-height:20px;text-align:center;">You&apos;re almost in!<br>Confirm your address to finish setting up your account.</p>

                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                                <tr>
                                    <td height="221" valign="top" align="center" style="height:221px;padding:34px 23px 0;border:1px solid #3d3538;border-radius:8px;text-align:center;">
                                        <p style="margin:0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:16px;font-weight:700;line-height:20px;">Welcome to SnappyStrip!</p>
                                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">One quick click verifies your email<br>and unlocks your saved strips.</p>
                                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:12px;border-collapse:separate;">
                                            <tr>
                                                <td height="40" align="center" bgcolor="#3d568f" style="height:40px;background:#3d568f;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                                    <a href="{{ .ConfirmationURL }}" target="_blank" rel="noreferrer noopener" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Confirm Email</a>
                                                </td>
                                            </tr>
                                        </table>
                                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">
                                            Not working? <a href="{{ .ConfirmationURL }}" target="_blank" rel="noreferrer noopener" style="color:#3d3538;text-decoration:underline;">Open confirmation link</a>
                                        </p>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                                <tr>
                                    <td height="72" valign="middle" bgcolor="#ffffff" style="height:72px;padding:0 13px;background:#ffffff;border:1px solid #3d3538;border-radius:8px;">
                                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                                            <tr>
                                                <td width="30" valign="middle" style="width:30px;color:#3d568f;font-family:Arial,sans-serif;font-size:24px;line-height:24px;">&#9432;</td>
                                                <td valign="middle" style="color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:left;">
                                                    This keeps your collection tied<br>to the right inbox, so your account<br>stays yours.
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0 0 24px;color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:center;">Ready to make something cute?</p>
                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto;border-collapse:separate;">
                                <tr>
                                    <td height="40" align="center" bgcolor="#fabac8" style="height:40px;background:#fabac8;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                        <a href="https://www.snappystrip.app/" target="_blank" rel="noreferrer noopener" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Open SnappyStrip</a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
```
