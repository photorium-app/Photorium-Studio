import os
import subprocess
import sys

print("Building web bundle...")
subprocess.run(["npm", "run", "build"], check=True)

print("Compiling binary AXML and generating signed Android APK...")
subprocess.run([sys.executable, "scripts/generate-clean-apk.py"], check=True)

