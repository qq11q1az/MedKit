import sys
import zipfile

apk, dex, arc = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(apk, 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(dex, arc)
print('dex added:', arc)
