# QR for signing in a phone

- `jsQR.js`: reads a QR code from camera pixels. jsQR 1.4.0 (npm, `dist/jsQR.js` unchanged), Apache 2.0. Safari on iPhone has no reader of its own.
- `qrmake.js`: draws one. QRCode for JavaScript by Kazuhiko Arase, MIT.

Both are loaded only when needed, by `providentDrive.phoneIn()` and `pairCode()` in `studio-base.js`. Neither uses the network.
