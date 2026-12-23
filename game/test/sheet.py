import sys
from PIL import Image
out,cols,w,*fs=sys.argv[1:];cols=int(cols);w=int(w);ims=[Image.open(f).convert('RGB') for f in fs];ims=[i.resize((w,round(i.height*w/i.width))) for i in ims]
h=max(i.height for i in ims);rows=-(-len(ims)//cols);S=Image.new('RGB',(cols*w,rows*h));[S.paste(im,((k%cols)*w,(k//cols)*h)) for k,im in enumerate(ims)];S.save(out)
