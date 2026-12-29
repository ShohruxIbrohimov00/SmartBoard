"""Runs SmartBoard over HTTPS for tablets and phones on the same Wi-Fi.

Browsers give the camera and microphone only to HTTPS pages, so this makes its
own certificate. It is for trying things out; a real server uses compose.yaml.
"""

import datetime
import ipaddress
import json
import os
import secrets
import socket
from pathlib import Path

HOST = os.getenv("BOARD_HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8443"))
root = Path(__file__).parent
folder = Path(os.getenv("DATA_DIR") or root / "data") / "try-web"


def addresses():
    """Private IPv4 addresses of this computer, the one used for internet first."""
    found = []
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))  # UDP: chooses a route, sends nothing
            found.append(s.getsockname()[0])
        except OSError:
            pass
    try:
        found += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    good = [a for a in dict.fromkeys(found) if ipaddress.ip_address(a).is_private]
    return [a for a in good if not a.startswith(("127.", "169.254."))]


def certificate(ips):
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    cert, key, note = (folder / n for n in ("cert.pem", "key.pem", "made.json"))
    today = datetime.datetime.now(datetime.timezone.utc)
    if cert.exists() and key.exists() and note.exists():
        made = json.loads(note.read_text())
        if made["ips"] == ips and made["until"] > today.timestamp() + 86400:
            return cert, key
    folder.mkdir(parents=True, exist_ok=True)
    secret = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "SmartBoard sinov")])
    until = today + datetime.timedelta(days=365)
    names = [x509.DNSName("localhost")]
    names += [x509.IPAddress(ipaddress.ip_address(a)) for a in ["127.0.0.1", *ips]]
    signed = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(secret.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(today - datetime.timedelta(days=1))
        .not_valid_after(until)
        .add_extension(x509.SubjectAlternativeName(names), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(
            x509.ExtendedKeyUsage([x509.ExtendedKeyUsageOID.SERVER_AUTH]),
            critical=False,
        )
        .sign(secret, hashes.SHA256())
    )
    key.write_bytes(
        secret.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    cert.write_bytes(signed.public_bytes(serialization.Encoding.PEM))
    note.write_text(json.dumps({"ips": ips, "until": until.timestamp()}))
    return cert, key


if __name__ == "__main__":
    ips = addresses()
    cert, key = certificate(ips)
    # Everyone on the Wi-Fi can reach this address, so opening a lesson needs a code.
    pin = os.environ.setdefault("BOARD_PIN", str(secrets.randbelow(900000) + 100000))

    import uvicorn

    from app import app

    print("\nSmartBoard, web sinov\n")
    for a in ips or ["127.0.0.1"]:
        print(f"  Manzil:      https://{a}:{PORT}")
    print(f"  Ustoz kodi:  {pin}\n")
    print("Planshet yoki telefon shu Wi-Fi tarmog'ida bo'lsin.")
    print("Brauzer ogohlantirsa: Qo'shimcha (Advanced), keyin Davom etish (Proceed).")
    print("To'xtatish: Ctrl+C\n", flush=True)
    uvicorn.run(
        app,
        host=HOST,
        port=PORT,
        ssl_certfile=str(cert),
        ssl_keyfile=str(key),
        ws_max_size=6291456,
        log_level="warning",
        access_log=False,
    )
