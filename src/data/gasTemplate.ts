export const GAS_CODE_GS_TEMPLATE = `/**
 * HumasLoka — Google Drive Storage Bridge (Google Apps Script Web App)
 *
 * Cara Deployment:
 * 1. Buka https://script.google.com/ -> Proyek Baru.
 *    (Catatan untuk akun @guru.sma.belajar.id / Google Workspace: jika opsi
 *     "Anyone" diblokir admin sekolah, buat proyek ini memakai akun @gmail.com
 *     pribadi, lalu bagikan/Share folder Drive sekolah sebagai Editor ke akun tsb.)
 * 2. Tempel seluruh kode ini ke Code.gs, lalu sesuaikan ROOT_FOLDER_ID.
 * 3. Jalankan fungsi "cekIzinDrive" satu kali di editor untuk menyelesaikan "Review Permissions".
 * 4. Klik "Deploy" -> "New deployment" -> Type: "Web app".
 * 5. Execute as: "Me".
 * 6. Who has access: "Anyone" (wajib "Anyone" agar browser tidak terkena blokir CORS / Failed to fetch).
 * 7. Salin Web App URL yang berakhiran /exec dan tempel pada tab Pengaturan & Integrasi.
 * 8. Setiap kali mengubah Code.gs, klik Deploy -> Manage deployments -> Edit -> Version: "New version" -> Deploy.
 */

// Ganti dengan ID Folder Google Drive utama sekolah Anda
// (Contoh URL folder: https://drive.google.com/drive/folders/1AbCDefGhIjKLmNoP)
const ROOT_FOLDER_ID = 'GANTI_DENGAN_ID_FOLDER_GOOGLE_DRIVE_SEKOLAH';

const SUBFOLDER_MAP = {
  mou_pdf: '01_Dokumen_MoU_PDF',
  partner_logos: '02_Logo_Mitra',
  activity_gallery: '03_Galeri_Kegiatan',
  publication_proofs: '04_Bukti_Publikasi',
};

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({
      status: 'ready',
      service: 'HumasLoka Google Drive Storage Bridge',
      timestamp: new Date().toISOString(),
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

// Jalankan fungsi ini sekali dari editor Apps Script untuk memberi izin akses Google Drive
function cekIzinDrive() {
  const folder = getOrCreateTargetFolder('mou_pdf');
  Logger.log('Akses Google Drive aktif. Folder target: ' + folder.getName());
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Payload request kosong.');
    }

    const body = JSON.parse(e.postData.contents);
    const action = body.action || 'upload';

    if (action === 'delete') {
      return handleDelete(body.fileId);
    }

    return handleUpload(body);
  } catch (err) {
    return jsonResponse({
      status: 'error',
      error: err && err.message ? err.message : String(err),
    });
  }
}

function handleUpload(body) {
  const fileName = body.fileName || 'berkas_humas_' + Date.now();
  const mimeType = body.mimeType || 'application/octet-stream';
  const base64Data = body.base64Data;
  const folderKey = body.folder || 'mou_pdf';

  if (!base64Data) {
    throw new Error('Data Base64 berkas tidak ditemukan.');
  }

  const targetFolder = getOrCreateTargetFolder(folderKey);
  const decodedBytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(decodedBytes, mimeType, fileName);

  const file = targetFolder.createFile(blob);

  // Atur izin agar publik dapat melihat pratinjau PDF & gambar di portal
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return jsonResponse({
    status: 'success',
    fileId: file.getId(),
    fileName: file.getName(),
    mimeType: file.getMimeType(),
    viewUrl: file.getUrl(),
  });
}

function handleDelete(fileId) {
  if (!fileId) {
    throw new Error('fileId wajib diisi untuk operasi hapus.');
  }
  const file = DriveApp.getFileById(fileId);
  file.setTrashed(true);
  return jsonResponse({
    status: 'success',
    deletedFileId: fileId,
  });
}

function getOrCreateTargetFolder(folderKey) {
  const rootFolder =
    ROOT_FOLDER_ID && ROOT_FOLDER_ID !== 'GANTI_DENGAN_ID_FOLDER_GOOGLE_DRIVE_SEKOLAH'
      ? DriveApp.getFolderById(ROOT_FOLDER_ID)
      : DriveApp.getRootFolder();

  const subfolderName = SUBFOLDER_MAP[folderKey] || '99_Lainnya_HumasLoka';
  const folders = rootFolder.getFoldersByName(subfolderName);

  if (folders.hasNext()) {
    return folders.next();
  }
  return rootFolder.createFolder(subfolderName);
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
`;
