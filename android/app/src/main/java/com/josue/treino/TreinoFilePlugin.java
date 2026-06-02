package com.josue.treino;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "TreinoFile")
public class TreinoFilePlugin extends Plugin {

    @PluginMethod()
    public void saveFile(PluginCall call) {
        String filename = call.getString("filename");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        String base64 = call.getString("base64");

        if (filename == null || filename.trim().isEmpty()) {
            call.reject("Nome do arquivo não informado.");
            return;
        }

        if (base64 == null || base64.trim().isEmpty()) {
            call.reject("Conteúdo do arquivo não informado.");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);

        startActivityForResult(call, intent, "saveFileResult");
    }

    @ActivityCallback()
    private void saveFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Salvamento cancelado.");
            return;
        }

        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("Destino do arquivo não selecionado.");
            return;
        }

        try {
            String base64 = call.getString("base64");
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
                if (output == null) {
                    call.reject("Não foi possível abrir o destino do arquivo.");
                    return;
                }
                output.write(bytes);
            }

            JSObject ret = new JSObject();
            ret.put("uri", uri.toString());
            call.resolve(ret);
        } catch (Exception exception) {
            call.reject("Erro ao salvar arquivo.", exception);
        }
    }

    @PluginMethod()
    public void pickJson(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "application/json", "text/plain", "application/octet-stream" });
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        startActivityForResult(call, intent, "pickJsonResult");
    }

    @ActivityCallback()
    private void pickJsonResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Importação cancelada.");
            return;
        }

        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("Arquivo não selecionado.");
            return;
        }

        try (InputStream input = getContext().getContentResolver().openInputStream(uri)) {
            if (input == null) {
                call.reject("Não foi possível abrir o arquivo selecionado.");
                return;
            }

            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) {
                output.write(buffer, 0, read);
            }

            JSObject ret = new JSObject();
            ret.put("content", output.toString(StandardCharsets.UTF_8.name()));
            ret.put("uri", uri.toString());
            ret.put("name", readDisplayName(uri));
            call.resolve(ret);
        } catch (Exception exception) {
            call.reject("Erro ao importar arquivo.", exception);
        }
    }

    private String readDisplayName(Uri uri) {
        try (android.database.Cursor cursor = getContext().getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) return cursor.getString(index);
            }
        } catch (Exception ignored) {
        }
        return "";
    }
}
