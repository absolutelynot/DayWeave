package app.dayweave.mobile;

import android.content.Context;
import android.util.AtomicFile;

import android.util.JsonReader;
import android.util.JsonToken;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;

/** The single local document is replaced atomically, even when the process is killed. */
final class LocalStore {
    static final int LIMIT = 32 * 1024 * 1024;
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

    // Avoid building a second full tree of years of data after validation in storage.js.
    private static boolean hasEnvelope(String value) throws IOException {
        boolean format = false, version = false, days = false, settings = false;
        try (JsonReader json = new JsonReader(new StringReader(value))) {
            json.beginObject();
            while (json.hasNext()) {
                switch (json.nextName()) {
                    case "format":
                        format = "dayweave".equals(json.nextString());
                        break;
                    case "version":
                        version = json.nextInt() == 1;
                        break;
                    case "days":
                        days = json.peek() == JsonToken.BEGIN_OBJECT;
                        json.skipValue();
                        break;
                    case "settings":
                        settings = json.peek() == JsonToken.BEGIN_OBJECT;
                        json.skipValue();
                        break;
                    default:
                        json.skipValue();
                }
            }
            json.endObject();
            return format && version && days && settings && json.peek() == JsonToken.END_DOCUMENT;
        }
    }

    synchronized boolean save(String value) {
        FileOutputStream stream = null;
        try {
            byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > LIMIT || bytes.length == 0) return false;
            if (!hasEnvelope(value)) return false;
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
