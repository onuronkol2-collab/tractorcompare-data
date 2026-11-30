// Diesel in litres per hectare, DLG PowerMix field cycle, page 1 of each report.
export const pairs = {
  "t7": {
    "label": "New Holland T7.225",
    "a": {
      "name": "Auto Command",
      "rate": 5.7,
      "report": 7565,
      "pdf": "PowerMix_%20Datasheet_NH%20T7.225%20AC_EN.pdf"
    },
    "b": {
      "name": "Dynamic Command",
      "rate": 5.4,
      "report": 7566,
      "pdf": "PowerMix_Datasheet_NH_T7.225%20DC_EN.pdf"
    }
  },
  "mf8s": {
    "label": "Massey Ferguson 8S.265 Xtra",
    "a": {
      "name": "Dyna-VT",
      "rate": 5.5,
      "report": 7582,
      "pdf": "PM%20datasheet_MF_8S265_DVT_20260309_EN.pdf"
    },
    "b": {
      "name": "Dyna E-Power",
      "rate": 5.4,
      "report": 7583,
      "pdf": "PM%20datasheet_MF_8S.265_DEP_20260309_EN.pdf"
    }
  }
};
export const reportBase = "https://pruefberichte.dlg.org/filestorage/";
