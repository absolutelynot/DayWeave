package app.dayweave.mobile;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.time.LocalDate;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicBoolean;

final class MediaBridge {
    private static final int REPORT=201, PHOTO=202, CAMERA=203, EXPORT=204, IMPORT=205, WATCH=206;
    private final MainActivity app;
    private final ExecutorService executor;
    private final File capture;
    private final AtomicBoolean busy=new AtomicBoolean();
    final MediaLibrary images;
    private volatile Uri shared;
    private boolean ready;

    MediaBridge(MainActivity app,ExecutorService executor){
        this.app=app;
        this.executor=executor;
        images=new MediaLibrary(app);
        capture=new File(new File(app.getCacheDir(),"camera"),"capture.jpg");
    }
    private Uri cameraUri(){
        return FileProvider.getUriForFile(app,app.getPackageName()+".camera",capture);
    }
    void ready(){
        ready=true;
        if(shared!=null) app.emit("shared","");
    }
    @SuppressWarnings("deprecation")
    void receive(Intent intent) {
        if(intent==null || !Intent.ACTION_SEND.equals(intent.getAction()) ||
                intent.getType()==null || !intent.getType().startsWith("image/")) return;
        Uri source;
        try {
            source=Build.VERSION.SDK_INT>=33 ? intent.getParcelableExtra(Intent.EXTRA_STREAM,Uri.class)
                    : intent.getParcelableExtra(Intent.EXTRA_STREAM);
        } catch(RuntimeException e){return;}
        if(source==null || !"content".equals(source.getScheme())
                || (app.getPackageName()+".camera").equals(source.getAuthority())
                || (intent.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION)==0) return;
        shared=source;
        if(ready) app.emit("shared","");
    }

    @JavascriptInterface public void acceptShared(String kind) {
        Uri image=shared;
        shared=null;
        if(image!=null && ("photo".equals(kind)||"report".equals(kind)||"watch".equals(kind)))
            process("watch".equals(kind)?WATCH:"photo".equals(kind)?PHOTO:REPORT,image);
    }
    @JavascriptInterface public String list(){return images.list();}
    @JavascriptInterface public String keep(String id,String day,String kind){return images.keep(id,day,kind);}
    @JavascriptInterface public boolean discard(String id){return images.discard(id);}
    @JavascriptInterface public void choose(String type) {
        app.runOnUiThread(()->{
            try {
                switch(type) {
                    case "camera":
                        if(capture.getParentFile()==null)throw new IllegalStateException();
                        if(capture.exists() && !capture.delete())throw new IllegalStateException();
                        if(!capture.getParentFile().isDirectory() && !capture.getParentFile().mkdirs())
                            throw new IllegalStateException();
                        Uri uri=cameraUri();
                        Intent intent=new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                                .putExtra(MediaStore.EXTRA_OUTPUT,uri)
                                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        intent.setClipData(ClipData.newRawUri("camera",uri));
                        app.startActivityForResult(intent,CAMERA);
                        break;
                    case "watch":
                    case "report":
                    case "photo":
                        app.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),
                                "watch".equals(type)?WATCH:"report".equals(type)?REPORT:PHOTO);
                        break;
                    case "export":
                        app.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/zip")
                                .putExtra(Intent.EXTRA_TITLE,"dayweave-photos-"+LocalDate.now()+".zip"),EXPORT);
                        break;
                    case "import":
                        app.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),IMPORT);
                        break;
                    default:break;
                }
            }catch(RuntimeException e){
                app.emit("error","无法打开相机或文件选择器，请尝试从相册选择");
            }
        });
    }
    boolean result(int request,int code,Intent data) {
        if(request<REPORT || request>WATCH) return false;
        if(code!=Activity.RESULT_OK) {
            if(request==CAMERA && capture.exists()) capture.delete();
            return true;
        }
        Uri uri=request==CAMERA?cameraUri():data==null?null:data.getData();
        if(uri==null || !"content".equals(uri.getScheme())){
            app.emit("error","未能读取所选文件"); return true;
        }
        process(request,uri);
        return true;
    }
    private void process(int request,Uri uri) {
        if(!busy.compareAndSet(false,true)){app.emit("error","请等待上一份文件处理完成");return;}
        app.emit("mediaBusy",request==REPORT?"正在本机识别报告…":request==WATCH?"正在本机识别运动截图…":"正在处理图片…");
        executor.execute(()->{
            Bitmap pic=null;
            try {
                if(request==EXPORT) {
                    try(OutputStream out=app.getContentResolver().openOutputStream(uri,"wt")){
                        if (out==null) throw new IllegalStateException();
                        app.emit("mediaSuccess","已导出 "+images.exportZip(out)+" 张图片");
                    }
                } else if(request==IMPORT) {
                    try(InputStream in=app.getContentResolver().openInputStream(uri)){
                        if (in==null) throw new IllegalStateException();
                        app.emit("mediaSuccess","已新增 "+images.importZip(in)+" 张图片，重复文件已跳过");
                    }
                } else if(request==WATCH) {
                    try(InputStream in=app.getContentResolver().openInputStream(uri)){
                        if(in==null)throw new IllegalStateException();
                        JSONObject result=FitReader.workout(in,(part,parts)->
                                app.emit("mediaBusy","本机识别运动图 · 第 "+part+" / "+parts+" 段"));
                        app.emit("watch",result.toString());
                    }catch(Exception | LinkageError | OutOfMemoryError ignored){
                        app.emit("mediaError","未能识别运动图，请裁出数据卡片重试，或选择手动记录");
                    }
                } else {
                    pic=images.read(uri);
                    boolean report=request==REPORT;
                    String id=images.stage(pic,report);
                    JSONObject payload=new JSONObject().put("id",id);
                    if(report) {
                        try {payload.put("ocr",FitReader.recognize(pic));}
                        catch(Exception | LinkageError ignored) {payload.put("ocrFailed",true);}
                    }
                    app.emit(report?"report":"photo",payload.toString());
                }
            } catch (Exception | OutOfMemoryError e) {
                app.emit("mediaError",request==IMPORT?"图片包格式不符或导入中断，已导入的文件会保留":
                        request==EXPORT?"导出失败，请检查剩余空间":"无法打开图片，请选清晰完整的 JPG 或 PNG 文件");
            } finally {
                busy.set(false);
                if(pic!=null)pic.recycle();
                if(request==CAMERA && capture.exists())capture.delete();
            }
        });
    }
}
