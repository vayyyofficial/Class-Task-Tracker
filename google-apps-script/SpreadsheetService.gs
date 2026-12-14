/**
 * SpreadsheetService.gs — Abstraksi Operasi Baca/Tulis Google Spreadsheet
 * Mengelola akses thread-safe menggunakan LockService dan mapping header otomatis.
 */

function openAppSpreadsheet_() {
  var id = getSpreadsheetId_();
  if (!id) {
    throw new Error('SPREADSHEET_ID belum dikonfigurasi pada Script Properties. Jalankan initializeDatabase() terlebih dahulu.');
  }
  return SpreadsheetApp.openById(id);
}

function getSheetOrThrow_(sheetName) {
  var ss = openAppSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Sheet "' + sheetName + '" tidak ditemukan. Jalankan initializeDatabase() untuk membuat struktur sheet.');
  }
  return sheet;
}

function withScriptLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function readSheetObjects_(sheetName) {
  var sheet = getSheetOrThrow_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function (h) { return String(h || '').trim(); });
  var rows = [];

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var isEmpty = row.every(function (cell) { return cell === '' || cell === null; });
    if (isEmpty) continue;

    var obj = { _rowNumber: r + 1 };
    for (var c = 0; c < headers.length; c++) {
      var key = headers[c];
      if (!key) continue;
      var cellVal = row[c];
      if (cellVal instanceof Date) {
        obj[key] = cellVal.toISOString();
      } else {
        obj[key] = cellVal === null || cellVal === undefined ? '' : cellVal;
      }
    }
    rows.push(obj);
  }
  return rows;
}

function appendSheetObject_(sheetName, record) {
  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var rowValues = headers.map(function (col) {
      var val = record[col];
      return val === undefined || val === null ? '' : val;
    });
    sheet.appendRow(rowValues);
    return record;
  });
}

function updateSheetRowByKey_(sheetName, keyCol, keyValue, patchObj) {
  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var lastRow = sheet.getLastRow();
    var lastCol = headers.length;
    if (lastRow < 2) return null;

    var keyColIndex = headers.indexOf(keyCol);
    if (keyColIndex < 0) throw new Error('Kolom kunci tidak valid: ' + keyCol);

    var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (var i = 0; i < values.length; i++) {
      if (String(values[i][keyColIndex]) === String(keyValue)) {
        var currentObj = {};
        for (var c = 0; c < headers.length; c++) {
          var colName = headers[c];
          currentObj[colName] = patchObj.hasOwnProperty(colName) ? patchObj[colName] : values[i][c];
        }
        var nextRow = headers.map(function (h) {
          return currentObj[h] === undefined || currentObj[h] === null ? '' : currentObj[h];
        });
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([nextRow]);
        return currentObj;
      }
    }
    return null;
  });
}

function deleteSheetRowsWhere_(sheetName, predicateFn) {
  return withScriptLock_(function () {
    var sheet = getSheetOrThrow_(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (header) { return String(header || '').trim(); });
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return 0;

    var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
    var deleted = 0;

    for (var i = values.length - 1; i >= 0; i--) {
      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        obj[headers[c]] = values[i][c];
      }
      if (predicateFn(obj)) {
        sheet.deleteRow(i + 2);
        deleted++;
      }
    }
    return deleted;
  });
}
