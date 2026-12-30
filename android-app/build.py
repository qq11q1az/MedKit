from pathlib import Path
import re,os,shutil,tempfile,subprocess,zipfile
src=Path(__file__).resolve().parent
p=src/'assets/www'
os.chdir(src)
def bundle():
 def js(f):
  code=(p/f).read_text('utf8')
  if '</script' in code.lower():code=re.sub(r'</script',lambda m:'<\\/'+m[0][2:],code,flags=re.I)
  return '<script>\n'+code+'\n</script>'
 html=(p/'index.html').read_text('utf8')
 html=re.sub(r'<link rel="stylesheet" href="(.*?)">',lambda m:'<style>\n'+(p/m[1]).read_text('utf8')+'\n</style>',html)
 html=re.sub(r'<script src="(.*?)"></script>',lambda m:js(m[1]),html)
 data=sorted(f.relative_to(p).as_posix() for f in (p/'data').rglob('*.js') if f.name not in ('clinical.js','writing.js','reference.js'))
 html=html.replace('</body>','\n'.join(map(js,data))+'\n</body>')
 return html
jdk=Path(os.getenv("G7_JDK","C:/android-tools/jdk17"))
sdk=Path(os.getenv("G7_SDK","C:/android-tools/sdk"))
bt=sdk/'build-tools/34.0.0'
jar=sdk/'platforms/android-34/android.jar'
java=jdk/'bin/java.exe'
sign=bt/'lib/apksigner.jar'
def run(*args):
 subprocess.run(list(map(str,args)),check=True)
with tempfile.TemporaryDirectory() as folder:
 t=Path(folder)
 for n in ['classes','dex']:(t/n).mkdir()
 run(bt/'aapt2.exe','compile','--dir','res','-o',t/'res.zip')
 run(bt/'aapt2.exe','link','-o',t/'base.apk','-I',jar,'--manifest','AndroidManifest.xml','-R',t/'res.zip','-A','assets','--min-sdk-version','24','--target-sdk-version','34','--auto-add-overlay')
 run(jdk/'bin/javac.exe','-encoding','UTF-8','-source','8','-target','8','-Xlint:-options','-bootclasspath',jar,'-d',t/'classes',*Path('src').rglob('*.java'))
 with zipfile.ZipFile(t/'classes.jar','w') as z:
  for f in (t/'classes').rglob('*.class'):z.write(f,f.relative_to(t/'classes'))
 run(java,'-cp',bt/'lib/d8.jar','com.android.tools.r8.D8','--lib',jar,'--min-api','24','--output',t/'dex',t/'classes.jar')
 with zipfile.ZipFile(t/'base.apk') as base, zipfile.ZipFile(t/'merged.apk','w') as z:
  for entry in base.infolist():z.writestr(entry.filename,base.read(entry),compress_type=entry.compress_type)
  z.write(t/'dex/classes.dex','classes.dex')
 run(bt/'zipalign.exe','-f','-p','4',t/'merged.apk',t/'aligned.apk')
 run(java,'-jar',sign,'sign','--ks',Path.home()/'.android/debug.keystore','--ks-key-alias','androiddebugkey','--ks-pass','pass:android','--key-pass','pass:android','--out',t/'signed.apk',t/'aligned.apk')
 run(java,'-jar',sign,'verify','--verbose',t/'signed.apk')
 with zipfile.ZipFile(t/'signed.apk') as z:
  assert not z.testzip()
  for f in p.rglob('*'):
   if f.is_file():assert z.read(f.relative_to(src).as_posix())==f.read_bytes(),f
 (t/'demo.html').write_bytes(bundle().encode())
 for f,name in [('signed.apk','医疗百宝箱-V11.0.apk'),('demo.html','医疗百宝箱-V11.0-演示页.html')]:
  dest=src.parent/name
  if dest.exists():
   history=src.parent/'历史版本';history.mkdir(exist_ok=True)
   shutil.copy2(dest,Path(tempfile.mkdtemp(dir=history))/name)
  tmp=dest.with_suffix('.new')
  shutil.copyfile(t/f,tmp);tmp.replace(dest)
  assert dest.read_bytes()==(t/f).read_bytes()
  print(dest)
