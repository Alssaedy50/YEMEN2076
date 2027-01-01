package com.yemen2076.futurehorizons;

import android.app.Activity;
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
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String UPDATES_DIR = "yemen2076_updates";
    private static final long MIN_VALID_APK_BYTES = 100000L;
    private static final int MAX_REDIRECTS = 8;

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
        String cleaned = version.replaceAll("[^0-9A-Za-z._-]", "");
        return cleaned.isEmpty() ? "latest" : cleaned;
    }

    private boolean isDirectApkUrl(String urlStr) {
        if (urlStr == null) return false;
        String lower = urlStr.toLowerCase(Locale.ROOT);
        int qIdx = lower.indexOf('?');
        if (qIdx >= 0) {
            lower = lower.substring(0, qIdx);
        }
        return lower.endsWith(".apk");
    }

    private File getZipPartFile(String version) {
        return new File(getUpdatesDir(), "Yemen2076-" + sanitizeVersion(version) + ".zip.part");
    }

    private File getApkPartFile(String version) {
        return new File(getUpdatesDir(), "Yemen2076-" + sanitizeVersion(version) + ".apk.part");
    }

    private File getApkFile(String version) {
        return new File(getUpdatesDir(), "Yemen2076-" + sanitizeVersion(version) + ".apk");
    }

    private long getBestPartialBytes(String version) {
        File zipPart = getZipPartFile(version);
        File apkPart = getApkPartFile(version);
        long zLen = zipPart.exists() ? zipPart.length() : 0L;
        long aLen = apkPart.exists() ? apkPart.length() : 0L;
        return Math.max(zLen, aLen);
    }

    @PluginMethod
    public void getPendingState(PluginCall call) {
        String version = sanitizeVersion(call.getString("version", "latest"));
        File apk = getApkFile(version);
        JSObject ret = new JSObject();
        ret.put("downloadedBytes", getBestPartialBytes(version));
        ret.put("hasExtractedApk", apk.exists() && apk.length() > MIN_VALID_APK_BYTES);
        ret.put("isDownloading", isRunning.get());
        call.resolve(ret);
    }

    @PluginMethod
    public void clearPending(PluginCall call) {
        String version = sanitizeVersion(call.getString("version", "latest"));
        cancelRequested.set(true);
        File zipPart = getZipPartFile(version);
        File apkPart = getApkPartFile(version);
        File apk = getApkFile(version);
        if (zipPart.exists()) zipPart.delete();
        if (apkPart.exists()) apkPart.delete();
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
    public void openExternal(PluginCall call) {
        String urlStr = call.getString("url");
        if (urlStr == null) {
            call.reject("Missing external URL");
            return;
        }
        String trimmed = urlStr.trim();
        if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
            call.reject("Only http/https URLs are allowed");
            return;
        }
        final Uri uri = Uri.parse(trimmed);
        runOnHostUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                Context host = getActivity() != null ? getActivity() : getContext();
                host.startActivity(intent);
                JSObject ret = new JSObject();
                ret.put("opened", true);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Unable to open browser");
            }
        });
    }

    @PluginMethod
    public void installExtracted(PluginCall call) {
        String version = sanitizeVersion(call.getString("version", "latest"));
        File apk = getApkFile(version);
        if (!apk.exists() || apk.length() < MIN_VALID_APK_BYTES) {
            call.reject("Extracted APK not found");
            return;
        }
        launchOrRequestPermission(apk);
        JSObject ret = new JSObject();
        ret.put("launched", true);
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
        final String trimmedUrl = urlStr.trim();
        if (!trimmedUrl.startsWith("https://") && !trimmedUrl.startsWith("http://")) {
            call.reject("Invalid download URL scheme");
            return;
        }
        if (!isRunning.compareAndSet(false, true)) {
            call.reject("Download already in progress");
            return;
        }
        cancelRequested.set(false);
        call.resolve();

        executor.execute(() -> {
            boolean directApk = isDirectApkUrl(trimmedUrl);
            File partFile = directApk ? getApkPartFile(version) : getZipPartFile(version);
            File apkFile = getApkFile(version);
            long knownTotalBytes = -1L;
            try {
                // If already extracted/downloaded, jump straight to install
                if (apkFile.exists() && apkFile.length() > MIN_VALID_APK_BYTES) {
                    launchOrRequestPermission(apkFile);
                    return;
                }

                // Step 1: Download using direct GET redirect chain (no HEAD request that some CDNs/proxies reject)
                long existingBytes = partFile.exists() ? partFile.length() : 0L;
                HttpURLConnection conn = openDownloadConnection(trimmedUrl, existingBytes);
                int status = conn.getResponseCode();

                // If server rejected Range with 416, check if partial file is actually valid; else restart from 0
                if (status == 416 && existingBytes > 0) {
                    conn.disconnect();
                    if (hasZipMagic(partFile)) {
                        conn = null;
                    } else {
                        partFile.delete();
                        existingBytes = 0L;
                        conn = openDownloadConnection(trimmedUrl, 0L);
                        status = conn.getResponseCode();
                    }
                }

                long totalBytes = -1L;
                boolean append = false;

                if (conn != null) {
                    String contentType = conn.getContentType();
                    if (contentType != null && contentType.toLowerCase(Locale.ROOT).contains("text/html")) {
                        conn.disconnect();
                        if (status == HttpURLConnection.HTTP_OK && existingBytes == 0L && partFile.exists()) {
                            partFile.delete();
                        }
                        emitProgress("error", existingBytes, knownTotalBytes, -1, "Unexpected HTML response instead of update package");
                        return;
                    }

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
                    } else {
                        conn.disconnect();
                        int pct = totalBytes > 0 ? (int) Math.min(99, (existingBytes * 100L) / totalBytes) : -1;
                        emitProgress("paused", existingBytes, totalBytes, pct, "HTTP " + status);
                        return;
                    }
                    knownTotalBytes = totalBytes;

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

                // Step 2: Prepare APK (supports both ZIP release wrapper and direct APK file)
                if (!hasZipMagic(partFile)) {
                    partFile.delete();
                    emitProgress("error", 0, 0, 0, "Downloaded file is corrupted or incomplete");
                    return;
                }

                emitProgress("extracting", partFile.length(), partFile.length(), 100, "");
                String manifestSha = "";
                if (directApk || looksLikeStandaloneApk(partFile)) {
                    moveOrCopyFile(partFile, apkFile);
                } else {
                    manifestSha = extractZipPackage(partFile, apkFile);
                }

                if (!apkFile.exists() || apkFile.length() < MIN_VALID_APK_BYTES) {
                    if (apkFile.exists()) apkFile.delete();
                    if (partFile.exists()) partFile.delete();
                    emitProgress("error", 0, 0, 0, "APK missing inside update package");
                    return;
                }

                String verifySha = (expectedSha != null && !expectedSha.isEmpty()) ? expectedSha : manifestSha;
                if (verifySha != null && !verifySha.isEmpty()) {
                    String actualSha = computeSha256(apkFile);
                    if (!verifySha.equalsIgnoreCase(actualSha)) {
                        apkFile.delete();
                        if (partFile.exists()) partFile.delete();
                        emitProgress("error", 0, 0, 0, "SHA-256 checksum mismatch");
                        return;
                    }
                }

                // Clean up temporary archive once APK is verified
                if (partFile.exists()) {
                    partFile.delete();
                }

                // Step 3: Launch Android Package Installer safely on UI thread
                launchOrRequestPermission(apkFile);
            } catch (Exception e) {
                long saved = partFile.exists() ? partFile.length() : 0L;
                int pct = (knownTotalBytes > 0 && saved > 0)
                    ? (int) Math.min(99, (saved * 100L) / knownTotalBytes)
                    : -1;
                emitProgress(
                    "paused",
                    saved,
                    knownTotalBytes,
                    pct,
                    e.getMessage() != null ? e.getMessage() : "Network error"
                );
            } finally {
                isRunning.set(false);
            }
        });
    }

    /**
     * Follows up to MAX_REDIRECTS (301/302/303/307/308) with GET directly so signed CDN URLs
     * (like GitHub Releases -> release-assets.githubusercontent.com) never fail a prior HEAD probe.
     */
    private HttpURLConnection openDownloadConnection(String urlStr, long rangeStart) throws Exception {
        String current = urlStr;
        for (int i = 0; i < MAX_REDIRECTS; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "Yemen2076-Updater/2.5.1");
            conn.setRequestProperty("Accept", "application/octet-stream, */*");
            if (rangeStart > 0) {
                conn.setRequestProperty("Range", "bytes=" + rangeStart + "-");
            }
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.trim().isEmpty()) {
                    throw new Exception("Redirect without Location header (HTTP " + code + ")");
                }
                current = new URL(new URL(current), loc.trim()).toString();
                if (!current.startsWith("https://") && !current.startsWith("http://")) {
                    throw new Exception("Unsupported redirect scheme");
                }
                continue;
            }
            return conn;
        }
        throw new Exception("Too many redirects while fetching update");
    }

    private boolean hasZipMagic(File file) {
        if (!file.exists() || file.length() < 4) return false;
        byte[] header = new byte[4];
        try (InputStream is = new FileInputStream(file)) {
            int n = is.read(header);
            return n == 4 && header[0] == 0x50 && header[1] == 0x4B;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean looksLikeStandaloneApk(File file) {
        boolean hasManifest = false;
        boolean hasNestedApk = false;
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(file)))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                String name = entry.getName();
                if ("AndroidManifest.xml".equals(name) || "classes.dex".equals(name)) {
                    hasManifest = true;
                } else if (name != null && name.toLowerCase(Locale.ROOT).endsWith(".apk")) {
                    hasNestedApk = true;
                }
                zis.closeEntry();
                if (hasNestedApk) return false;
            }
        } catch (Exception e) {
            return false;
        }
        return hasManifest;
    }

    private void moveOrCopyFile(File src, File dst) throws Exception {
        if (dst.exists()) dst.delete();
        if (src.renameTo(dst)) return;
        byte[] buf = new byte[16384];
        try (InputStream in = new BufferedInputStream(new FileInputStream(src));
             FileOutputStream out = new FileOutputStream(dst)) {
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            out.flush();
        }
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
                if (name.toLowerCase(Locale.ROOT).endsWith(".apk")) {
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

        if (tempApk.exists() && tempApk.length() > MIN_VALID_APK_BYTES) {
            moveOrCopyFile(tempApk, destApk);
            if (tempApk.exists()) tempApk.delete();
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

    private void runOnHostUiThread(Runnable action) {
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(action);
        } else {
            action.run();
        }
    }

    private void launchOrRequestPermission(File apkFile) {
        runOnHostUiThread(() -> {
            try {
                Context ctx = getActivity() != null ? getActivity() : getContext();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.getPackageManager().canRequestPackageInstalls()) {
                    emitProgress("permission_required", apkFile.length(), apkFile.length(), 100, "");
                    Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                    permIntent.setData(Uri.parse("package:" + ctx.getPackageName()));
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(permIntent);
                    return;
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
                emitProgress("installing", apkFile.length(), apkFile.length(), 100, "");
            } catch (Exception e) {
                emitProgress(
                    "error",
                    apkFile.length(),
                    apkFile.length(),
                    100,
                    e.getMessage() != null ? e.getMessage() : "Unable to launch package installer"
                );
            }
        });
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
