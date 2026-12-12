package app.dayweave.mobile;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapRegionDecoder;
import android.graphics.Color;
import android.graphics.Rect;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;

/** Bundled, on-device OCR. Layout parsing and review are shared with the JavaScript tests. */
final class FitReader {
    // A Fitdays body type grid contains many labels. Only the filled tile is selected.
    private static void line(JSONArray out, String text, Rect box, Bitmap image) throws JSONException {
        if (box == null || text == null || text.trim().isEmpty() || out.length()>=2500) return;
        int hits=0,total=0;
        for (int x=Math.max(0,box.left); x<Math.min(box.right,image.getWidth()); x+=3) {
            for (int y=Math.max(0,box.top); y<Math.min(box.bottom,image.getHeight()); y+=3) {
                int rgb=image.getPixel(x,y);
                total++;
                if (Color.green(rgb)-Color.red(rgb)>55 && Color.blue(rgb)-Color.red(rgb)>45)
                    hits++;
            }
        }
        out.put(new JSONArray().put(box.left).put(box.top).put(box.right).put(box.bottom).put(text)
                .put(total>0 && hits>total*.32));
    }
    // A workout share is tall. Decode overlapping strips to retain readable labels and small
    // numbers on long screenshots, without ever materializing the entire image or saving a copy.
    @SuppressWarnings("deprecation")
    static JSONObject workout(InputStream input, BiConsumer<Integer,Integer> progress) throws Exception {
        BitmapRegionDecoder decoder=BitmapRegionDecoder.newInstance(input,false);
        if(decoder==null)throw new IOException("Cannot open screenshot");
        try {
            int width=decoder.getWidth(),height=decoder.getHeight();
            if(width<160 || height<96 || width>8000 || height>45000 || (long)width*height>88000000L)
                throw new IOException("Invalid dimensions");
            BitmapFactory.Options opt=new BitmapFactory.Options();
            opt.inSampleSize=1;
            while(width/opt.inSampleSize>1740 || height/opt.inSampleSize>24000)opt.inSampleSize*=2;
            int size=opt.inSampleSize;
            int slice=Math.min(2304,Math.max(1408,(width/size)*2))*size;
            int overlap=Math.min(300,Math.max(150,width/size/5))*size;
            int parts=1+(int)Math.ceil(Math.max(0,height-slice)/(double)(slice-overlap));
            JSONArray rows=new JSONArray();
            try(TextRecognizer ocr=TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build())) {
                for(int y=0;y<height;y+=slice-overlap){
                    progress.accept(1+y/(slice-overlap),parts);
                    int bottom=Math.min(height,y+slice);
                    Bitmap strip=decoder.decodeRegion(new Rect(0,y,width,bottom),opt);
                    if(strip==null)throw new IOException("Cannot decode screenshot");
                    try {
                        Text result=Tasks.await(ocr.process(InputImage.fromBitmap(strip,0)),45,TimeUnit.SECONDS);
                        for(Text.TextBlock block:result.getTextBlocks())for(Text.Line line:block.getLines()){
                            Rect box=line.getBoundingBox();
                            String value=line.getText().trim();
                            if(box==null||value.isEmpty()||value.length()>90||rows.length()>=2200)continue;
                            int cy=box.centerY()*size;
                            if((y>0&&cy<overlap/2)||(bottom<height&&cy>=slice-overlap/2))continue;
                            rows.put(new JSONArray().put(box.left*size).put(y+box.top*size)
                                    .put(box.right*size).put(y+box.bottom*size).put(value));
                        }
                    } finally {strip.recycle();}
                    if(bottom==height)break;
                }
            }
            return new JSONObject().put("width",width).put("height",height).put("lines",rows);
        }finally{decoder.recycle();}
    }

    static JSONObject recognize(Bitmap bitmap) throws Exception {
        JSONArray rows=new JSONArray();
        TextRecognizer ocr=TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());
        try {
            Text result=Tasks.await(ocr.process(InputImage.fromBitmap(bitmap,0)),45,TimeUnit.SECONDS);
            for (Text.TextBlock block:result.getTextBlocks()) {
                for (Text.Line item:block.getLines()) {
                    line(rows,item.getText(),item.getBoundingBox(),bitmap);
                }
            }
            return new JSONObject().put("width",bitmap.getWidth()).put("height",bitmap.getHeight())
                    .put("lines",rows);
        } finally { ocr.close(); }
    }
}
