import sys
from PIL import Image
fs=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f) for f in fs]
W=390; ims=[i.resize((W,int(i.height*W/i.width))) for i in ims]
H=max(i.height for i in ims)
s=Image.new('RGB',(W*len(ims)+10*(len(ims)-1),H),'white')
x=0
for i in ims: s.paste(i,(x,0)); x+=W+10
s.save(out)
