#!/usr/bin/env python3
"""
Validate that all required dependencies are available and working
"""

import sys
import importlib
import subprocess
import platform

def check_python_version():
    """Check Python version"""
    version = sys.version_info
    print(f"Python version: {version.major}.{version.minor}.{version.micro}")
    
    if version.major < 3 or (version.major == 3 and version.minor < 8):
        print("❌ Python 3.8+ required")
        return False
    else:
        print("✅ Python version OK")
        return True

def check_package(package_name, import_name=None):
    """Check if a package is installed and importable"""
    if import_name is None:
        import_name = package_name
    
    try:
        module = importlib.import_module(import_name)
        version = getattr(module, '__version__', 'unknown')
        print(f"✅ {package_name}: {version}")
        return True
    except ImportError:
        print(f"❌ {package_name}: not installed")
        return False

def check_system_dependencies():
    """Check system dependencies"""
    print("\nChecking system dependencies...")
    
    dependencies = {
        'ffmpeg': 'ffmpeg -version',
        'curl': 'curl --version'
    }
    
    results = {}
    for dep, cmd in dependencies.items():
        try:
            result = subprocess.run(cmd.split(), capture_output=True, text=True)
            if result.returncode == 0:
                print(f"✅ {dep}: available")
                results[dep] = True
            else:
                print(f"❌ {dep}: not available")
                results[dep] = False
        except FileNotFoundError:
            print(f"❌ {dep}: not found")
            results[dep] = False
    
    return results

def check_gpu_support():
    """Check GPU support"""
    print("\nChecking GPU support...")
    
    try:
        import torch
        if torch.cuda.is_available():
            gpu_count = torch.cuda.device_count()
            gpu_name = torch.cuda.get_device_name(0) if gpu_count > 0 else "Unknown"
            print(f"✅ CUDA available: {gpu_count} GPU(s)")
            print(f"   Primary GPU: {gpu_name}")
            
            # Check CUDA version
            cuda_version = torch.version.cuda
            print(f"   CUDA version: {cuda_version}")
            return True
        else:
            print("⚠️  CUDA not available - will use CPU")
            return False
    except ImportError:
        print("❌ PyTorch not installed")
        return False

def main():
    """Main validation function"""
    print("🔍 Validating Whisper Transcription API Requirements")
    print("=" * 55)
    
    all_good = True
    
    # Check Python version
    print("\nChecking Python version...")
    if not check_python_version():
        all_good = False
    
    # Check Python packages
    print("\nChecking Python packages...")
    packages = [
        ('fastapi', 'fastapi'),
        ('uvicorn', 'uvicorn'),
        ('faster-whisper', 'faster_whisper'),
        ('torch', 'torch'),
        ('torchaudio', 'torchaudio'),
        ('silero-vad', 'silero_vad'),
        ('pydub', 'pydub'),
        ('aiofiles', 'aiofiles'),
        ('psutil', 'psutil'),
        ('python-multipart', 'multipart')
    ]
    
    for package_name, import_name in packages:
        if not check_package(package_name, import_name):
            all_good = False
    
    # Check system dependencies
    sys_deps = check_system_dependencies()
    if not sys_deps.get('ffmpeg', False):
        print("⚠️  ffmpeg is required for audio processing")
        all_good = False
    
    # Check GPU support
    gpu_available = check_gpu_support()
    
    # Summary
    print("\n" + "=" * 55)
    if all_good:
        print("🎉 All requirements satisfied!")
        if gpu_available:
            print("🚀 GPU acceleration available - optimal performance expected")
        else:
            print("💻 CPU-only mode - performance will be limited")
        print("\nYou can now run the API with:")
        print("  python main.py")
        print("  or")
        print("  uvicorn main:app --host 0.0.0.0 --port 8000")
        return 0
    else:
        print("❌ Some requirements are missing!")
        print("\nTo install missing packages:")
        print("  pip install -r requirements.txt")
        print("\nFor system dependencies:")
        if platform.system() == "Darwin":  # macOS
            print("  brew install ffmpeg")
        elif platform.system() == "Linux":
            print("  sudo apt-get install ffmpeg  # Ubuntu/Debian")
            print("  sudo yum install ffmpeg      # CentOS/RHEL")
        return 1

if __name__ == "__main__":
    sys.exit(main())
