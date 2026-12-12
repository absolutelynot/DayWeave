package app.dayweave.mobile;

import android.graphics.Bitmap;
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

import java.util.concurrent.TimeUnit;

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
