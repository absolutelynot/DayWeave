package app.dayweave.mobile;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Canvas;
import android.net.Uri;

import androidx.exifinterface.media.ExifInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Comparator;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** No shared storage permissions. Images and backups contain no source names or GPS metadata. */
final class MediaLibrary {
    private static final String TYPE = "(front|side|back|other|report)";
    private static final String UUID_JPG = "[a-f0-9]{32}\\.jpg";
    private static final Pattern SAVED = Pattern.compile("\\d{4}-\\d{2}-\\d{2}_" + TYPE + "_" + UUID_JPG);
    private static final Pattern TEMP = Pattern.compile("pending_" + UUID_JPG);
    private static final int MAX_FILE = 16 * 1024 * 1024;
    private final File folder;
    private final File drafts;
    private final Context context;

    MediaLibrary(Context context) {
        this.context = context.getApplicationContext();
        folder = new File(context.getNoBackupFilesDir(), "media");
        drafts = new File(context.getCacheDir(), "incoming");
        purgeOld(drafts);
        purgeOld(new File(context.getCacheDir(), "camera"));
    }

    private static void purgeOld(File dir) {
        File[] old = dir.listFiles();
        if (old == null) return;
        for (File file : old) {
            if (file.isFile() && file.lastModified() < System.currentTimeMillis()-86400000L)
                file.delete();
        }
    }
    private static void mkdir(File dir) throws IOException {
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Storage unavailable");
    }
    private static String token() { return UUID.randomUUID().toString().replace("-", ""); }

    private InputStream stream(Uri uri) throws IOException {
        if (!"content".equals(uri.getScheme())) throw new IOException("Wrong scheme");
        InputStream in = context.getContentResolver().openInputStream(uri);
        if (in == null) throw new IOException("Missing picture");
        return in;
    }

    Bitmap read(Uri uri) throws IOException {
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        try (InputStream in = stream(uri)) { BitmapFactory.decodeStream(in, null, options); }
        int w = options.outWidth, h = options.outHeight;
        if (w <= 0 || h <= 0 || w > 20000 || h > 20000) throw new IOException("Invalid dimensions");
        options.inJustDecodeBounds = false;
        options.inSampleSize = 1;
        while ((long)w / options.inSampleSize * h / options.inSampleSize > 7600000L
                || Math.max(w,h) / options.inSampleSize > 3800) options.inSampleSize *= 2;
        int rotation = 0;
        boolean flip = false;
        try (InputStream in = stream(uri)) {
            ExifInterface exif = new ExifInterface(in);
            rotation = exif.getRotationDegrees();
            flip = exif.isFlipped();
        } catch (IOException ignored) { }
        Bitmap bitmap;
        try (InputStream in = stream(uri)) { bitmap = BitmapFactory.decodeStream(in,null,options); }
        if (bitmap == null) throw new IOException("Cannot decode");
        if (rotation != 0 || flip) {
            Matrix matrix = new Matrix();
            if (flip) matrix.postScale(-1,1);
            matrix.postRotate(rotation);
            Bitmap oriented = Bitmap.createBitmap(bitmap,0,0,bitmap.getWidth(),bitmap.getHeight(),matrix,true);
            if (oriented != bitmap) bitmap.recycle();
            bitmap = oriented;
        }
        if (bitmap.hasAlpha()) {
            Bitmap opaque = Bitmap.createBitmap(bitmap.getWidth(),bitmap.getHeight(),Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(opaque);
            canvas.drawColor(Color.WHITE); canvas.drawBitmap(bitmap,0,0,null);
            bitmap.recycle();
            bitmap = opaque;
        }
        return bitmap;
    }
    String stage(Bitmap picture,boolean report) throws IOException {
        mkdir(drafts);
        String id = "pending_" + token() + ".jpg";
        try (OutputStream out = new FileOutputStream(new File(drafts,id))) {
            if (!picture.compress(Bitmap.CompressFormat.JPEG,report?96:90,out)) throw new IOException("Write failed");
        }
        return id;
    }
    String keep(String pending,String date,String kind) {
        try {
            if (!TEMP.matcher(pending).matches() || !kind.matches(TYPE)
                    || !LocalDate.parse(date).toString().equals(date)) return "";
            mkdir(folder);
            String id=date+"_"+kind+"_"+token()+".jpg";
            if (!SAVED.matcher(id).matches()) return "";
            Files.move(new File(drafts,pending).toPath(),new File(folder,id).toPath());
            return id;
        } catch (Exception e) {return "";}
    }
    boolean discard(String name) {
        if (name == null) return false;
        if (TEMP.matcher(name).matches()) return new File(drafts,name).delete();
        if (SAVED.matcher(name).matches()) return new File(folder,name).delete();
        return false;
    }
    private File[] files() {
        File[] saved = folder.listFiles((dir,name)->SAVED.matcher(name).matches());
        if (saved == null) return new File[0];
        Arrays.sort(saved, Comparator.comparingLong(File::lastModified).reversed());
        return saved;
    }
    String list() {
        JSONArray array = new JSONArray();
        for (File file : files()) {
            try {
                String[] parts=file.getName().split("_");
                array.put(new JSONObject().put("id",file.getName()).put("date",parts[0]).put("kind",parts[1]));
            } catch (JSONException ignored) { }
        }
        return array.toString();
    }
    InputStream open(String name,boolean small) throws IOException {
        File file;
        if (TEMP.matcher(name).matches()) file=new File(drafts,name);
        else if (SAVED.matcher(name).matches()) file=new File(folder,name);
        else throw new IOException("Invalid picture");
        if (!small) return new FileInputStream(file);
        BitmapFactory.Options opt = new BitmapFactory.Options();
        opt.inJustDecodeBounds=true;
        BitmapFactory.decodeFile(file.getAbsolutePath(),opt);
        opt.inSampleSize=1;
        while (Math.max(opt.outWidth,opt.outHeight)/opt.inSampleSize>560) opt.inSampleSize*=2;
        opt.inJustDecodeBounds=false;
        Bitmap thumb=BitmapFactory.decodeFile(file.getAbsolutePath(),opt);
        if (thumb==null) throw new IOException("Bad picture");
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        thumb.compress(Bitmap.CompressFormat.JPEG,85,bytes);
        thumb.recycle();
        return new ByteArrayInputStream(bytes.toByteArray());
    }
    int exportZip(OutputStream output) throws IOException {
        File[] saved=files();
        try (ZipOutputStream zip=new ZipOutputStream(new BufferedOutputStream(output))) {
            zip.setLevel(0);
            for (File file:saved) {
                zip.putNextEntry(new ZipEntry(file.getName()));
                Files.copy(file.toPath(),zip);
                zip.closeEntry();
            }
        }
        return saved.length;
    }
    int importZip(InputStream input) throws IOException {
        mkdir(drafts); mkdir(folder);
        int count=0,entries=0;
        long total=0;
        byte[] buffer = new byte[32768];
        try (ZipInputStream zip=new ZipInputStream(new BufferedInputStream(input))) {
            ZipEntry e;
            while ((e=zip.getNextEntry())!=null) {
                String name=e.getName();
                if (!SAVED.matcher(name).matches() || ++entries>2000) throw new IOException("Bad archive");
                LocalDate.parse(name.substring(0,10));
                File file=new File(folder,name);
                File tmp=File.createTempFile("import-",".tmp",drafts);
                try {
                    int length=0;
                    try (OutputStream out=new FileOutputStream(tmp)) {
                        int n;
                        while ((n=zip.read(buffer))!=-1) {
                            length+=n; total+=n;
                            if (length>MAX_FILE || total>2147483648L) throw new IOException("Size limit");
                            out.write(buffer,0,n);
                        }
                    }
                    BitmapFactory.Options opt=new BitmapFactory.Options();
                    opt.inJustDecodeBounds=true;
                    BitmapFactory.decodeFile(tmp.getAbsolutePath(),opt);
                    if (!"image/jpeg".equals(opt.outMimeType) || opt.outWidth<=0 || opt.outHeight<=0
                            || (long)opt.outWidth*opt.outHeight>8000000) throw new IOException("Invalid JPEG");
                    if (!file.exists()) {
                        Files.move(tmp.toPath(),file.toPath());
                        count++;
                    }
                } finally {if(tmp.exists()) tmp.delete();}
            }
        }
        if(entries==0) throw new IOException("Empty archive");
        return count;
    }
}
