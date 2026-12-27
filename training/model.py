import torch, torch.nn as nn, torch.nn.functional as F
def block(i, o, s=1, d=1): return nn.Sequential(nn.Conv2d(i, o, 3, s, d, d, bias=False), nn.BatchNorm2d(o), nn.ReLU(True))
def block1(i, o): return nn.Sequential(nn.Conv2d(i, o, 1, bias=False), nn.BatchNorm2d(o), nn.ReLU(True))
class EditFinder(nn.Module):
    """Small fully-convolutional network: RGB picture (0-1) -> chance that each 4 x 4 block was edited (logits).
    Full resolution is kept for the first layers because the traces are in the finest detail."""
    def __init__(s, c=12):
        super().__init__()
        s.a = nn.Sequential(block(3, c), nn.Conv2d(c, c, 3, 1, 1, groups=c, bias=False), block1(c, c)); s.b = nn.Sequential(block(c, 2 * c, 2), block(2 * c, 2 * c))
        s.c = nn.Sequential(block(2 * c, 4 * c, 2), block(4 * c, 4 * c), block(4 * c, 4 * c))
        s.d = nn.Sequential(block(4 * c, 6 * c, 2), block(6 * c, 6 * c, 1, 2), block(6 * c, 6 * c, 1, 4), block(6 * c, 6 * c, 1, 2))
        s.e = nn.Sequential(block(10 * c, 4 * c), block(4 * c, 4 * c), nn.Conv2d(4 * c, 1, 1))
    def forward(s, x):
        c = s.c(s.b(s.a(x * 2 - 1))); d = s.d(c)
        return s.e(torch.cat([c, F.interpolate(d, size=c.shape[-2:], mode="nearest")], 1))
