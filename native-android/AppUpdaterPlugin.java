package com.yemen2076.futurehorizons;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String UPDATES_DIR = "yemen2076_updates";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean isRunning = new AtomicBoolean(false);
    private final AtomicBoolean cancelRequested = new AtomicBoolean(false);

    private File getUpdatesDir() {
        File dir = new File(getContext().getCacheDir(), UPDATES_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private String sanitizeVersion(String version) {
        if (version == null) return "latest";
        return version.replaceAll("[^0-9A-Za-z._-]", "");
    }

    private File getPartFile(String version) {
        return new File(getUpdatesDir(), "Yemen2076-" + sanitizeVersion(version) + ".zip.part");
    }

    private File getApkFile(String version) {
        return new File(getUpdatesDir(), "Yemen2076-" + sanitizeVersion(version) + ".apk");
    }

    @PluginMethod
    public void getPendingState(PluginCall call) {
        String version = sanitizeVersion(call.getString("version", "latest"));
        File part = getPartFile(version);
        File apk = getApkFile(version);
        JSObject ret = new JSObject();
        ret.put("downloadedBytes", part.exists() ? part.length() : 0);
        ret.put("hasExtractedApk", apk.exists() && apk.length() > 100000);
        ret.put("isDownloading", isRunning.get());
        call.resolve(ret);
    }

    @PluginMethod
    public void clearPending(PluginCall call) {
        String version = sanitizeVersion(call.getString("version", "latest"));
        cancelRequested.set(true);
        File part = getPartFile(version);
        File apk = getApkFile(version);
        if (part.exists()) part.delete();
        if (apk.exists()) apk.delete();
        JSObject ret = new JSObject();
        ret.put("cleared", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void pauseDownload(PluginCall call) {
        cancelRequested.set(true);
        JSObject ret = new JSObject();
        ret.put("paused", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void installExtracted(PluginCall call) {
        String version = sanitizeVersion(call.getString("version", "latest"));
        File apk = getApkFile(version);
        if (!apk.exists() || apk.length() < 100000) {
            call.reject("Extracted APK not found");
            return;
        }
        boolean launched = launchApkInstaller(apk);
        JSObject ret = new JSObject();
        ret.put("launched", launched);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        final String urlStr = call.getString("url");
        final String version = sanitizeVersion(call.getString("version", "latest"));
        final String expectedSha = call.getString("sha256", "");

        if (urlStr == null || urlStr.trim().isEmpty()) {
            call.reject("Missing download URL");
            return;
        }
        if (!isRunning.compareAndSet(false, true)) {
            call.reject("Download already in progress");
            return;
        }
        cancelRequested.set(false);
        call.resolve();

        executor.execute(() -> {
            File partFile = getPartFile(version);
            File apkFile = getApkFile(version);
            long knownTotalBytes = -1L;
            try {
                // If already extracted, jump straight to install
                if (apkFile.exists() && apkFile.length() > 100000) {
                    launchOrRequestPermission(apkFile);
                    return;
                }

                // Step 1: Resolve redirects manually so Range header is preserved across GitHub CDN redirect
                String finalUrl = resolveFinalUrl(urlStr);
                long existingBytes = partFile.exists() ? partFile.length() : 0L;

                HttpURLConnection conn = openConnection(finalUrl, existingBytes);
                int status = conn.getResponseCode();

                long totalBytes = -1L;
                boolean append = false;

                if (status == HttpURLConnection.HTTP_PARTIAL) {
                    append = true;
                    long remaining = conn.getContentLengthLong();
                    if (remaining > 0) {
                        totalBytes = existingBytes + remaining;
                    }
                } else if (status == HttpURLConnection.HTTP_OK) {
                    append = false;
                    existingBytes = 0L;
                    totalBytes = conn.getContentLengthLong();
                } else if (status == 416 && existingBytes > 0) {
                    // File already fully downloaded
                    conn.disconnect();
                    conn = null;
                } else {
                    conn.disconnect();
                    int pct = totalBytes > 0 ? (int) Math.min(99, (existingBytes * 100L) / totalBytes) : -1;
                    emitProgress("paused", existingBytes, totalBytes, pct, "HTTP " + status);
                    return;
                }
                knownTotalBytes = totalBytes;

                if (conn != null) {
                    long downloaded = existingBytes;
                    long lastEmit = 0L;
                    byte[] buffer = new byte[16384];
                    try (InputStream in = new BufferedInputStream(conn.getInputStream());
                         FileOutputStream out = new FileOutputStream(partFile, append)) {
                        int read;
                        while ((read = in.read(buffer)) != -1) {
                            if (cancelRequested.get()) {
                                out.flush();
                                int pct = totalBytes > 0 ? (int) Math.min(99, (downloaded * 100L) / totalBytes) : -1;
                                emitProgress("paused", downloaded, totalBytes, pct, "");
                                return;
                            }
                            out.write(buffer, 0, read);
                            downloaded += read;
                            long now = System.currentTimeMillis();
                            if (now - lastEmit >= 150) {
                                int pct = totalBytes > 0 ? (int) Math.min(99, (downloaded * 100L) / totalBytes) : 0;
                                emitProgress("downloading", downloaded, totalBytes, pct, "");
                                lastEmit = now;
                            }
                        }
                        out.flush();
                    } finally {
                        conn.disconnect();
                    }
                    emitProgress("downloading", downloaded, totalBytes > 0 ? totalBytes : downloaded, 100, "");
                }

                // Step 2: Extract APK from ZIP (with Zip-Slip protection & optional SHA-256 verification)
                emitProgress("extracting", partFile.length(), partFile.length(), 100, "");
                String manifestSha = extractZipPackage(partFile, apkFile);
                if (!apkFile.exists() || apkFile.length() < 100000) {
                    partFile.delete();
                    emitProgress("error", 0, 0, 0, "APK missing inside ZIP");
                    return;
                }

                String verifySha = (expectedSha != null && !expectedSha.isEmpty()) ? expectedSha : manifestSha;
                if (verifySha != null && !verifySha.isEmpty()) {
                    String actualSha = computeSha256(apkFile);
                    if (!verifySha.equalsIgnoreCase(actualSha)) {
                        apkFile.delete();
                        partFile.delete();
                        emitProgress("error", 0, 0, 0, "Checksum mismatch");
                        return;
                    }
                }

                // Clean up ZIP archive once APK is verified
                partFile.delete();

                // Step 3: Launch Android Package Installer
                launchOrRequestPermission(apkFile);
            } catch (Exception e) {
                long saved = partFile.exists() ? partFile.length() : 0L;
                int pct = (knownTotalBytes > 0 && saved > 0)
                    ? (int) Math.min(99, (saved * 100L) / knownTotalBytes)
                    : -1;
                emitProgress("paused", saved, knownTotalBytes, pct, e.getMessage() != null ? e.getMessage() : "Network error");
            } finally {
                isRunning.set(false);
            }
        });
    }

    private String resolveFinalUrl(String urlStr) throws Exception {
        String current = urlStr;
        for (int i = 0; i < 6; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod("HEAD");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("User-Agent", "Yemen2076-Updater");
            int code = conn.getResponseCode();
            String loc = conn.getHeaderField("Location");
            conn.disconnect();
            if ((code == 301 || code == 302 || code == 303 || code == 307 || code == 308) && loc != null) {
                current = new URL(new URL(current), loc).toString();
            } else {
                break;
            }
        }
        return current;
    }

    private HttpURLConnection openConnection(String urlStr, long rangeStart) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(30000);
        conn.setRequestProperty("User-Agent", "Yemen2076-Updater");
        if (rangeStart > 0) {
            conn.setRequestProperty("Range", "bytes=" + rangeStart + "-");
        }
        return conn;
    }

    private String extractZipPackage(File zipFile, File destApk) throws Exception {
        String manifestSha = "";
        File tempApk = new File(destApk.getParentFile(), destApk.getName() + ".tmp");
        if (tempApk.exists()) tempApk.delete();

        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            byte[] buf = new byte[16384];
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory()) {
                    zis.closeEntry();
                    continue;
                }
                String name = new File(entry.getName()).getName();
                if (name.endsWith(".apk")) {
                    try (FileOutputStream fos = new FileOutputStream(tempApk)) {
                        int n;
                        while ((n = zis.read(buf)) != -1) {
                            fos.write(buf, 0, n);
                        }
                        fos.flush();
                    }
                } else if ("manifest.json".equalsIgnoreCase(name)) {
                    StringBuilder sb = new StringBuilder();
                    int n;
                    while ((n = zis.read(buf)) != -1) {
                        sb.append(new String(buf, 0, n, "UTF-8"));
                    }
                    try {
                        JSONObject obj = new JSONObject(sb.toString());
                        manifestSha = obj.optString("sha256", "");
                    } catch (Exception ignored) {}
                }
                zis.closeEntry();
            }
        }

        if (tempApk.exists() && tempApk.length() > 100000) {
            if (destApk.exists()) destApk.delete();
            tempApk.renameTo(destApk);
        }
        return manifestSha;
    }

    private String computeSha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[16384];
        try (InputStream is = new FileInputStream(file)) {
            int n;
            while ((n = is.read(buf)) != -1) {
                digest.update(buf, 0, n);
            }
        }
        byte[] hash = digest.digest();
        StringBuilder hex = new StringBuilder();
        for (byte b : hash) {
            hex.append(String.format("%02x", b));
        }
        return hex.toString();
    }

    private void launchOrRequestPermission(File apkFile) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.getPackageManager().canRequestPackageInstalls()) {
            emitProgress("permission_required", apkFile.length(), apkFile.length(), 100, "");
            Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
            permIntent.setData(Uri.parse("package:" + ctx.getPackageName()));
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(permIntent);
            return;
        }
        launchApkInstaller(apkFile);
        emitProgress("installing", apkFile.length(), apkFile.length(), 100, "");
    }

    private boolean launchApkInstaller(File apkFile) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.getPackageManager().canRequestPackageInstalls()) {
            Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
            permIntent.setData(Uri.parse("package:" + ctx.getPackageName()));
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(permIntent);
            return false;
        }
        Uri apkUri = FileProvider.getUriForFile(
            ctx,
            ctx.getPackageName() + ".fileprovider",
            apkFile
        );
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
        return true;
    }

    private void emitProgress(String phase, long downloaded, long total, int percent, String error) {
        JSObject data = new JSObject();
        data.put("phase", phase);
        data.put("downloadedBytes", downloaded);
        data.put("totalBytes", total);
        data.put("percent", percent);
        if (error != null && !error.isEmpty()) {
            data.put("error", error);
        }
        notifyListeners("updateProgress", data);
    }
}
