from importlib.metadata import version
import cv2, numpy, PIL, torch, torchvision
print({p: version(p) for p in ('torch','torchvision','basicsr','realesrgan','opencv-python-headless','numpy','pillow')}, flush=True)
print('Torch CUDA available:', torch.cuda.is_available(), '; intra-op threads:', torch.get_num_threads(), flush=True)
import basicsr, realesrgan
print(basicsr.__file__, realesrgan.__file__)
