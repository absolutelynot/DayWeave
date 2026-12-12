package app.dayweave.mobile;

import android.content.Context;
import android.util.AtomicFile;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** The single local document is replaced atomically, even when the process is killed. */
final class LocalStore {
    static final int LIMIT = 8 * 1024 * 1024;
    private final AtomicFile document;

    LocalStore(Context context) {
        document = new AtomicFile(new File(context.getNoBackupFilesDir(), "dayweave.json"));
    }

    static String readText(InputStream in) throws IOException {
        if (in == null) throw new IOException("Missing input");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int count;
        while ((count = in.read(buf)) != -1) {
            if (out.size() + count > LIMIT) throw new IOException("Too large");
            out.write(buf, 0, count);
        }
        if (out.size() == 0) throw new IOException("Empty input");
        return out.toString(StandardCharsets.UTF_8.name());
    }

    synchronized String load() {
        if (!document.getBaseFile().exists() &&
                !new File(document.getBaseFile() + ".bak").exists()) return "";
        try (InputStream in = document.openRead()) {
            return readText(in);
        } catch (IOException e) {
            // An unreadable file must never be treated as a fresh install.
            return "!unreadable!";
        }
    }

    synchronized boolean save(String value) {
        FileOutputStream stream = null;
        try {
            byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > LIMIT || bytes.length == 0) return false;
            JSONObject doc = new JSONObject(value);
            if (!"dayweave".equals(doc.optString("format")) || doc.optInt("version") != 1
                    || doc.optJSONObject("days") == null || doc.optJSONObject("settings") == null)
                return false;
            stream = document.startWrite();
            stream.write(bytes);
            document.finishWrite(stream);
            return true;
        } catch (Exception e) {
            if (stream != null) document.failWrite(stream);
            return false;
        }
    }
}
