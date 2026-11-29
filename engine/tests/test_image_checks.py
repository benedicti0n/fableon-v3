import sys, os, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from image_checks import check

d = tempfile.mkdtemp()
flat = os.path.join(d, "f1.jpg"); Image.new("RGB", (540, 960), (180, 180, 180)).save(flat)
assert check(flat)["issues"], "flat image should fail"
rng = np.random.default_rng(3)
busy = (rng.random((960, 540, 3)) * 255).astype("uint8")
p = os.path.join(d, "f2.jpg"); Image.fromarray(busy).save(p)
assert not check(p)["issues"], "busy image should pass"
print("image checks ok")
