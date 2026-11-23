"""Isolated Windows measurement wrapper around the unmodified official CLI."""
import ctypes
from ctypes import wintypes
import json
from pathlib import Path
import runpy
import sys
from time import perf_counter

class Counters(ctypes.Structure):
    _fields_ = [("cb", wintypes.DWORD), ("page_faults", wintypes.DWORD)] + [
        (name, ctypes.c_size_t) for name in (
            "peak_working_set", "working_set", "quota_peak_paged_pool", "quota_paged_pool",
            "quota_peak_nonpaged_pool", "quota_nonpaged_pool", "pagefile_usage", "peak_pagefile_usage"
        )
    ]

kernel = ctypes.WinDLL("kernel32", use_last_error=True)
kernel.GetCurrentProcess.restype = wintypes.HANDLE
kernel.SetPriorityClass.argtypes = [wintypes.HANDLE, wintypes.DWORD]
kernel.SetPriorityClass.restype = wintypes.BOOL
psapi = ctypes.WinDLL("psapi", use_last_error=True)
psapi.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD]
psapi.GetProcessMemoryInfo.restype = wintypes.BOOL
handle = kernel.GetCurrentProcess()
below_normal = 0x4000
if not kernel.SetPriorityClass(handle, below_normal):
    raise ctypes.WinError(ctypes.get_last_error())

started = perf_counter()
import cv2
import torch

cv2.setNumThreads(1)
torch.set_num_threads(2)
torch.set_num_interop_threads(1)
if torch.version.cuda is not None or torch.cuda.is_available():
    raise RuntimeError("Expected the CPU-only PyTorch wheel")
script = Path(sys.argv[1]).resolve(strict=True)
sys.argv = [str(script), *sys.argv[2:]]
print("RUNTIME " + json.dumps({"python": sys.version, "torch": torch.__version__, "cuda": torch.version.cuda,
      "intra_threads": torch.get_num_threads(), "inter_threads": torch.get_num_interop_threads(),
      "opencv_threads": cv2.getNumThreads(), "priority": "BelowNormal"}), flush=True)
try:
    inference_started = perf_counter()
    runpy.run_path(str(script), run_name="__main__")
finally:
    now = perf_counter()
    counts = Counters()
    counts.cb = ctypes.sizeof(counts)
    if not psapi.GetProcessMemoryInfo(handle, ctypes.byref(counts), counts.cb):
        raise ctypes.WinError(ctypes.get_last_error())
    print("METRICS " + json.dumps({"official_cli_seconds": now - inference_started,
          "wrapper_with_imports_seconds": now - started, "peak_working_set_bytes": counts.peak_working_set,
          "peak_pagefile_bytes": counts.peak_pagefile_usage}), flush=True)
