package app.dayweave.mobile;

import android.app.Activity;
import android.content.Context;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

/** Keeps the workout visible and emits local, cancellable cues. Never modifies system volume. */
final class CoachSignals {
    private final Activity activity;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private ToneGenerator player;
    private final Vibrator vibrator;
    private boolean closed;

    @SuppressWarnings("deprecation")
    CoachSignals(Activity activity) {
        this.activity=activity;
        vibrator=Build.VERSION.SDK_INT>=31 ?
                activity.getSystemService(VibratorManager.class).getDefaultVibrator() :
                (Vibrator)activity.getSystemService(Context.VIBRATOR_SERVICE);
    }
    @JavascriptInterface public void awake(boolean enabled) {
        activity.runOnUiThread(()->{
            if(enabled)activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }
    @JavascriptInterface public void arm(String phase,long deadline,boolean sound,boolean haptic) {
        activity.runOnUiThread(()->{
            handler.removeCallbacksAndMessages(null);
            long ms=deadline-System.currentTimeMillis();
            long maximum="cardio".equals(phase)?18001000L:3601000L;
            if(closed || ms<100 || ms>maximum || !(sound||haptic))return;
            if(("rest".equals(phase) || "cardio".equals(phase)) && ms>9200)
                handler.postDelayed(()->play(1,sound,haptic),Math.max(0,ms-10000));
            if(ms>3000)handler.postDelayed(()->play(0,sound,haptic),ms-3000);
            if(ms>2000)handler.postDelayed(()->play(0,sound,haptic),ms-2000);
            if(ms>1000)handler.postDelayed(()->play(0,sound,haptic),ms-1000);
            handler.postDelayed(()->play(2,sound,haptic),ms);
        });
    }
    @JavascriptInterface public void preview(boolean sound,boolean haptic){
        activity.runOnUiThread(()->play(1,sound,haptic));
    }
    private void play(int cue,boolean sound,boolean haptic){
        if(closed)return;
        try {
            if(haptic && vibrator!=null && vibrator.hasVibrator())
                vibrator.vibrate(VibrationEffect.createOneShot(cue==2?380:cue==1?210:65,
                        VibrationEffect.DEFAULT_AMPLITUDE));
            if(sound) {
                if(player==null)player=new ToneGenerator(AudioManager.STREAM_MUSIC,62);
                int tone=cue==2?ToneGenerator.TONE_PROP_ACK:cue==1?ToneGenerator.TONE_PROP_BEEP2:
                        ToneGenerator.TONE_PROP_BEEP;
                player.startTone(tone,cue==0?100:400);
            }
        } catch(RuntimeException ignored){ }
    }
    void release(){
        closed=true;
        handler.removeCallbacksAndMessages(null);
        if(player!=null)player.release();
    }
}
