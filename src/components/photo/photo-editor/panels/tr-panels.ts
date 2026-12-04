// Turkish texts of the PhotoEditor's document panels (Layers, Channels, Paths, History, Adjustments, Properties,
// Histogram, Navigator, Info, Actions, Comments), their kinds, effects, blend modes and undo step names.
const tr: Record<string, string> = {
  // panel names and shared
  "Layers": "Katmanlar", "Channels": "Kanallar", "Paths": "Yollar", "History": "Geçmiş", "Adjustments": "Ayarlamalar",
  "Properties": "Özellikler", "Histogram": "Histogram", "Navigator": "Gezgin", "Info": "Bilgi", "Actions": "Eylemler",
  "Comments": "Yorumlar", "No document open": "Açık belge yok", "{0}: slider": "{0}: kaydırıcı", "Delete": "Sil",
  "Renamed to {0}": "Yeni adı: {0}", "{0} added": "{0} eklendi", "{0} deleted": "{0} silindi", "Name": "Ad",
  "{0}: {1}": "{0}: {1}", "{0} copy": "{0} kopyası", "{0}…": "{0}…", "──────────": "──────────",

  // layer kinds, tags, attributes
  "Pixel layer": "Piksel katmanı", "Text layer": "Yazı katmanı", "Shape layer": "Şekil katmanı", "Fill layer": "Dolgu katmanı",
  "Adjustment layer": "Ayar katmanı", "Group": "Grup", "Smart object": "Akıllı nesne", "Artboard": "Çalışma yüzeyi",
  "No Color": "Renk yok", "Red": "Kırmızı", "Orange": "Turuncu", "Yellow": "Sarı", "Green": "Yeşil", "Blue": "Mavi",
  "Violet": "Mor", "Gray": "Gri", "Visible": "Görünür", "Hidden": "Gizli", "Locked": "Kilitli", "Empty": "Boş",
  "Clipping mask": "Kırpma maskesi", "Layer mask": "Katman maskesi", "Vector mask": "Vektör maskesi", "Effects": "Efektler",
  "Linked": "Bağlı",

  // layer effects
  "Drop Shadow": "Gölge", "Inner Shadow": "İç Gölge", "Outer Glow": "Dış Işıma", "Inner Glow": "İç Işıma",
  "Bevel & Emboss": "Eğim ve Kabartma", "Satin": "Saten", "Color Overlay": "Renk Kaplaması", "Gradient Overlay": "Degrade Kaplaması",
  "Pattern Overlay": "Desen Kaplaması", "Stroke": "Kontur",

  // blend modes
  "Pass Through": "Geçirgen", "Normal": "Normal", "Dissolve": "Erit", "Darken": "Koyulaştır", "Multiply": "Çarp",
  "Color Burn": "Renk Yanması", "Linear Burn": "Doğrusal Yanma", "Darker Color": "Daha Koyu Renk", "Lighten": "Açıklaştır",
  "Screen": "Ekran", "Color Dodge": "Renk Soldurma", "Linear Dodge (Add)": "Doğrusal Soldurma (Ekle)", "Lighter Color": "Daha Açık Renk",
  "Overlay": "Bindirme", "Soft Light": "Yumuşak Işık", "Hard Light": "Sert Işık", "Vivid Light": "Canlı Işık",
  "Linear Light": "Doğrusal Işık", "Pin Light": "Nokta Işık", "Hard Mix": "Sert Karışım", "Difference": "Fark",
  "Exclusion": "Dışlama", "Subtract": "Çıkar", "Divide": "Böl", "Hue": "Ton", "Saturation": "Doygunluk", "Color": "Renk",
  "Luminosity": "Parlaklık",

  // Layers panel
  "Kind": "Tür", "Effect": "Efekt", "Mode": "Kip", "Attribute": "Nitelik", "Filter by": "Filtre ölçütü", "Filter value": "Filtre değeri",
  "Any": "Herhangi", "Filter by name": "Ada göre filtrele", "Filter layers": "Katmanları filtrele", "Filtering on": "Filtreleme açık",
  "Filter off": "Filtre kapalı", "Filter on": "Filtre açık", "Blend mode": "Karıştırma kipi", "Blend mode: {0}": "Karıştırma kipi: {0}",
  "Opacity": "Opaklık", "Fill": "Dolgu", "Lock": "Kilitle", "Lock transparent pixels": "Saydam pikselleri kilitle",
  "Lock image pixels": "Görüntü piksellerini kilitle", "Lock position": "Konumu kilitle",
  "Prevent auto-nesting in artboards": "Çalışma yüzeylerine otomatik yerleşmeyi engelle", "Lock all": "Tümünü kilitle",
  "{0}: on": "{0}: açık", "{0}: off": "{0}: kapalı", "Only {0} visible": "Yalnız {0} görünür", "All layers visible": "Tüm katmanlar görünür",
  "{0} shown": "{0} gösterildi", "{0} hidden": "{0} gizlendi", "Mask enabled": "Maske etkin", "Mask disabled": "Maske devre dışı",
  "Showing the mask of {0}": "{0} maskesi gösteriliyor", "Showing the image": "Görüntü gösteriliyor", "Mask loaded as selection": "Maske seçim olarak yüklendi",
  "Painting on the mask of {0}": "{0} maskesine boyanıyor", "Layer transparency loaded as selection": "Katman saydamlığı seçim olarak yüklendi",
  "Painting on the layer": "Katmana boyanıyor", "Visibility": "Görünürlük",
  "Clipped to the layer below": "Alttaki katmana kırpılmış", "Expand {0}": "{0} öğesini aç", "Collapse {0}": "{0} öğesini kapat",
  "Ctrl+click: load as selection": "Ctrl+tık: seçim olarak yükle", "Unlink mask": "Maske bağını kopar", "Link mask": "Maskeyi bağla",
  "Click: paint on the mask · Shift: disable · Alt: view alone": "Tık: maskeye boya · Shift: devre dışı · Alt: yalnız göster",
  "Layer name": "Katman adı", "Hide effects": "Efektleri gizle", "Show effects": "Efektleri göster", "{0} expanded": "{0} açıldı",
  "{0} collapsed": "{0} kapandı", "Moved {0} {1}": "{0} taşındı: {1}", "{0} layers": "{0} katman", "into {0}": "{0} içine",
  "above {0}": "{0} üstüne", "below {0}": "{0} altına", "{0} moved up": "{0} yukarı taşındı", "{0} moved down": "{0} aşağı taşındı",
  "{0} layers deleted": "{0} katman silindi", "Layer": "Katman", "Color tag: {0}": "Renk etiketi: {0}",
  "Create Clipping Mask": "Kırpma Maskesi Oluştur", "Release Clipping Mask": "Kırpma Maskesini Kaldır", "Layers linked": "Katmanlar bağlandı",
  "Layers unlinked": "Katman bağları koptu", "Mask added to {0}": "{0} katmanına maske eklendi", "Group added": "Grup eklendi",
  "Layer deleted": "Katman silindi", "Blending Options…": "Karıştırma Seçenekleri…", "Solid Color…": "Düz Renk…", "Gradient…": "Degrade…",
  "Pattern…": "Desen…", "Layer actions": "Katman eylemleri", "Link layers": "Katmanları bağla", "Add a layer style": "Katman stili ekle",
  "Add mask": "Maske ekle", "New fill or adjustment layer": "Yeni dolgu ya da ayar katmanı", "New group": "Yeni grup", "New layer": "Yeni katman",
  "Delete layer": "Katmanı sil", "hidden": "gizli", "shown": "görünür", "Duplicate Layer…": "Katmanı Çoğalt…", "Delete Layer": "Katmanı Sil",
  "Group Layers": "Katmanları Grupla", "Ungroup Layers": "Grubu Çöz", "Convert to Smart Object": "Akıllı Nesneye Dönüştür",
  "Rasterize Layer": "Katmanı Pikselleştir", "Merge Down": "Aşağı Birleştir", "Copy Layer Style": "Katman Stilini Kopyala",
  "Paste Layer Style": "Katman Stilini Yapıştır", "Clear Layer Style": "Katman Stilini Temizle",

  // Channels panel
  "RGB": "RGB", "{0} channel": "{0} kanalı", "spot color": "spot renk", "Channel name": "Kanal adı", "Quick Mask": "Hızlı Maske",
  "{0} loaded as selection": "{0} seçim olarak yüklendi", "Selection saved as {0}": "Seçim {0} olarak kaydedildi",
  "Channel": "Kanal", "Load as Selection": "Seçim Olarak Yükle", "Rename Channel": "Kanalı Yeniden Adlandır", "Duplicate Channel": "Kanalı Çoğalt",
  "Delete Channel": "Kanalı Sil", "Channel actions": "Kanal eylemleri", "Load channel as selection": "Kanalı seçim olarak yükle",
  "Save selection as channel": "Seçimi kanal olarak kaydet", "Duplicate channel": "Kanalı çoğalt", "New channel": "Yeni kanal", "Delete channel": "Kanalı sil",

  // Adjustments panel
  "Brightness": "Aydınlık", "Contrast": "Kontrast", "Levels": "Düzeyler", "Curves": "Eğriler", "Exposure": "Pozlama",
  "Vibrance": "Canlılık", "Color Balance": "Renk Dengesi", "Black & White": "Siyah Beyaz", "Photo Filter": "Fotoğraf Filtresi",
  "Channel Mixer": "Kanal Karıştırıcı", "Color Lookup": "Renk Arama", "Invert": "Ters Çevir", "Posterize": "Posterleştir",
  "Threshold": "Eşik", "Gradient Map": "Degrade Eşleme", "Selective Color": "Seçici Renk", "Temperature": "Sıcaklık", "Tint": "Renk Tonu",
  "Shadows": "Gölgeler", "Highlights": "Vurgular", "Whites": "Beyazlar", "Blacks": "Siyahlar",
  "Brighten": "Aydınlat", "Punchy": "Canlı", "Warm": "Sıcak", "Cool": "Soğuk", "Muted": "Sönük", "Lift Shadows": "Gölgeleri Aç",
  "{0}: not available": "{0}: kullanılamıyor", "{0} adjustment layer added": "{0} ayar katmanı eklendi", "Preset {0} added": "{0} hazır ayarı eklendi",
  "Add an adjustment": "Ayarlama ekle", "Adjustment layers": "Ayar katmanları", "Presets": "Hazır ayarlar", "Adjustment presets": "Ayarlama hazır ayarları",

  // Paths panel
  "Path filled": "Yol dolduruldu", "Choose an unlocked pixel layer to fill": "Doldurmak için kilitsiz bir piksel katmanı seç",
  "Path stroked": "Yol konturlandı", "Choose an unlocked pixel layer to stroke": "Kontur için kilitsiz bir piksel katmanı seç",
  "Work path made from the selection": "Seçimden iş yolu yapıldı", "Vector mask added to {0}": "{0} katmanına vektör maskesi eklendi",
  "Work path saved as {0}": "İş yolu {0} olarak kaydedildi", "{0} is the clipping path": "{0} kırpma yolu oldu", "No clipping path": "Kırpma yolu yok",
  "work path": "iş yolu", "clipping path": "kırpma yolu", "Path name": "Yol adı", "Work Path": "İş Yolu", "Clipping path": "Kırpma yolu",
  "Clip": "Kırp", "Draw with the pen tool, or make a work path from the selection.": "Kalem aracıyla çiz ya da seçimden bir iş yolu yap.",
  "Save Path…": "Yolu Kaydet…", "Rename Path": "Yolu Yeniden Adlandır", "Duplicate Path": "Yolu Çoğalt",
  "Delete Path": "Yolu Sil", "Make Selection": "Seçim Yap", "Fill Path": "Yolu Doldur", "Stroke Path": "Yolu Konturla",
  "Make Vector Mask": "Vektör Maskesi Yap", "Clipping Path": "Kırpma Yolu", "Path": "Yol", "Path actions": "Yol eylemleri",
  "Fill path with foreground color": "Yolu ön plan rengiyle doldur", "Stroke path with brush": "Yolu fırçayla konturla",
  "Load path as a selection": "Yolu seçim olarak yükle", "Make work path from selection": "Seçimden iş yolu yap", "Add vector mask": "Vektör maskesi ekle",
  "New path": "Yeni yol", "Delete path": "Yolu sil", "New Path": "Yeni Yol", "Path 1": "Yol 1", "Save Path": "Yolu Kaydet", "Make Work Path": "İş Yolu Yap",
  "Add Vector Mask": "Vektör Maskesi Ekle",

  // History panel
  "Reverted to {0}": "{0} durumuna dönüldü", "Opening state": "Açılış durumu", "State after {0}": "{0} sonrası durum",
  "History brush source: {0}": "Geçmiş fırçası kaynağı: {0}", "{0} taken": "{0} alındı", "{0} steps deleted": "{0} adım silindi",
  "{0} opened": "{0} açıldı", "snapshot": "anlık görüntü", "undone": "geri alındı", "history brush source": "geçmiş fırçası kaynağı",
  "Set the history brush source": "Geçmiş fırçasının kaynağını ayarla", "Snapshot name": "Anlık görüntü adı", "History states": "Geçmiş durumları",
  "Go to this state": "Bu duruma git", "Set as history brush source": "Geçmiş fırçası kaynağı yap", "New Snapshot": "Yeni Anlık Görüntü",
  "Rename Snapshot": "Anlık Görüntüyü Yeniden Adlandır", "New Document from State": "Durumdan Yeni Belge", "Delete Snapshot": "Anlık Görüntüyü Sil",
  "History actions": "Geçmiş eylemleri", "{0} / {1}": "{0} / {1}", "New document from current state": "Geçerli durumdan yeni belge",
  "New snapshot": "Yeni anlık görüntü", "Snapshot {0}": "Anlık Görüntü {0}", "Revert to {0}": "{0} Durumuna Dön",

  // Properties panel
  "Add Layer Mask": "Katman Maskesi Ekle", "{0} layers · {1}": "{0} katman · {1}", "Transform": "Dönüştür", "X": "X", "Y": "Y", "W": "G", "H": "Y",
  "{0}: {1} px": "{0}: {1} px", "Flipped horizontally": "Yatay çevrildi", "Flipped vertically": "Dikey çevrildi", "Flip horizontal": "Yatay çevir",
  "Flip vertical": "Dikey çevir", "Layer Mask": "Katman Maskesi", "Vector Mask": "Vektör Maskesi", "Density": "Yoğunluk", "Feather": "Yumuşatma",
  "Enabled": "Etkin", "Mask inverted": "Maske ters çevrildi", "Select and Mask…": "Seç ve Maskele…", "Delete {0}": "{0} sil", "Masks": "Maskeler",
  "Curves changed": "Eğriler değişti", "Reset": "Sıfırla", "{0} reset": "{0} sıfırlandı", "Clip to layer below": "Alttaki katmana kırp",
  "Gradient fill": "Degrade dolgu", "Pattern fill": "Desen dolgu", "Gradients…": "Degradeler…", "Patterns…": "Desenler…", "Fill color": "Dolgu rengi",
  "Fill color {0}": "Dolgu rengi {0}", "Shape fill": "Şekil dolgusu", "Shape stroke": "Şekil konturu", "Stroke width": "Kontur kalınlığı",
  "Corner radius": "Köşe yarıçapı", "Sides": "Kenar sayısı", "Star indent": "Yıldız girintisi", "Path {0} × {1} px": "Yol {0} × {1} px", "Shape": "Şekil",
  "Text changed": "Metin değişti", "Type": "Yazı", "Text": "Metin", "Size": "Boyut", "Text color": "Yazı rengi", "Text color {0}": "Yazı rengi {0}",
  "Character…": "Karakter…", "Paragraph…": "Paragraf…", "{0} · {1} × {2} px{3}": "{0} · {1} × {2} px{3}", "Embedded": "Gömülü", "linked": "bağlı",
  "Smart Filters": "Akıllı Filtreler", "Smart Object": "Akıllı Nesne", "Edit Contents": "İçeriği Düzenle", "Document": "Belge", "Canvas": "Tuval",
  "Resolution": "Çözünürlük", "bit": "bit", "Profile": "Profil", "Image Size…": "Görüntü Boyutu…", "Canvas Size…": "Tuval Boyutu…",
  // adjustment parameters
  "Amount": "Miktar", "In black": "Giriş siyahı", "In white": "Giriş beyazı", "Gamma": "Gama", "Out black": "Çıkış siyahı", "Out white": "Çıkış beyazı",
  "Highlight hue": "Vurgu tonu", "Highlight saturation": "Vurgu doygunluğu", "Shadow hue": "Gölge tonu", "Shadow saturation": "Gölge doygunluğu",
  "Balance": "Denge", "Aqua": "Camgöbeği", "Purple": "Eflatun", "Magenta": "Macenta", "Tint hue": "Renk tonu", "Tint amount": "Renk miktarı",
  "Preserve luminosity": "Parlaklığı koru", "Angle": "Açı", "Flip": "Çevir", "Horizontal": "Yatay", "Vertical": "Dikey", "Roughness": "Pürüzlülük",
  "Seed": "Tohum", "Top": "Üst", "Right": "Sağ", "Bottom": "Alt", "Left": "Sol", "Ratio": "Oran", "Width": "Genişlik", "Height": "Yükseklik",
  "Expand": "Genişlet", "Level": "Düzey", "Softness": "Yumuşaklık", "Midpoint": "Orta nokta", "Roundness": "Yuvarlaklık",

  // Histogram panel
  "Colors": "Renkler", "All channels": "Tüm kanallar", "Display": "Görünüm", "Source": "Kaynak", "Entire image": "Tüm görüntü",
  "Selected layer": "Seçili katman", "Selection": "Seçim", "Histogram source changed": "Histogram kaynağı değişti", "Statistics channel": "İstatistik kanalı",
  "Updating…": "Güncelleniyor…", "Statistics": "İstatistikler", "Mean": "Ortalama", "Std dev": "Std sapma", "Median": "Ortanca", "Pixels": "Piksel",
  "Count": "Sayı", "Percentile": "Yüzdelik",

  // Navigator panel
  "View position": "Görünüm konumu", "Showing {0}, {1} to {2}, {3}": "Gösterilen: {0}, {1} – {2}, {3}", "Zoom {0} %": "Yakınlaştırma %{0}",
  "Zoom": "Yakınlaştırma", "Zoom out": "Uzaklaştır", "Zoom in": "Yakınlaştır",

  // Info panel
  "RGB Color": "RGB Renk", "HSB Color": "HSB Renk", "Lab Color": "Lab Renk", "CMYK Color": "CMYK Renk", "Grayscale": "Gri Tonlama",
  "Web Color": "Web Rengi", "First color readout": "Birinci renk okuması", "Second color readout": "İkinci renk okuması", "Position": "Konum",
  "Selection size": "Seçim boyutu", "Color samplers": "Renk örnekleyiciler",
  "Doc: {0} × {1} px · {2} ppi · {3} {4} bit · {5}": "Belge: {0} × {1} px · {2} ppi · {3} {4} bit · {5}",

  // Actions panel
  "{0} played": "{0} oynatıldı", "{0} stopped{1}": "{0} durdu{1}", "{0} failed: {1}": "{0} başarısız: {1}", "Recording {0}": "{0} kaydediliyor",
  "Recording stopped": "Kayıt durdu", "Set {0}": "Küme {0}", "Set 1": "Küme 1", "Action {0}": "Eylem {0}", "Actions exported": "Eylemler dışa aktarıldı",
  "{0} action sets imported": "{0} eylem kümesi içe aktarıldı", "Not an actions file: {0}": "Eylem dosyası değil: {0}", "Include {0}": "{0} dahil",
  "{0} on": "{0} açık", "{0} off": "{0} kapalı", "Include all steps of {0}": "{0} eyleminin tüm adımları dahil", "Show the dialog": "İletişim kutusunu göster",
  "recording": "kaydediliyor", "New Action…": "Yeni Eylem…", "New Set…": "Yeni Küme…", "Import Actions…": "Eylemleri İçe Aktar…",
  "Export Actions…": "Eylemleri Dışa Aktar…", "Reset Actions": "Eylemleri Sıfırla", "Actions reset": "Eylemler sıfırlandı", "Action controls": "Eylem denetimleri",
  "Stop recording": "Kaydı durdur", "Begin recording": "Kaydı başlat", "Play selection": "Seçimi oynat", "Create new set": "Yeni küme oluştur",
  "Create new action": "Yeni eylem oluştur", "Actions menu": "Eylemler menüsü", "Default Actions": "Varsayılan Eylemler", "Vignette": "Vinyet",
  "Sepia Tone": "Sepya Tonu", "Resize for Web": "Web İçin Boyutlandır", "Watermark": "Filigran",

  // Comments panel
  "You": "Sen", "Comment on {0}": "{0} üzerine yorum", "Comment added to {0}": "{0} katmanına yorum eklendi", "resolved": "çözüldü",
  "Go to comment": "Yoruma git", "Reopen": "Yeniden aç", "Resolve": "Çöz", "Comment resolved": "Yorum çözüldü", "Comment reopened": "Yorum yeniden açıldı",
  "No comments yet": "Henüz yorum yok", "No open comments": "Açık yorum yok", "Show resolved": "Çözülenleri göster", "{0} open": "{0} açık",
  "New comment": "Yeni yorum", "Comment text": "Yorum metni", "Comment on {0}…": "{0} üzerine yorum…", "Select a layer to comment on": "Yorum için bir katman seç",
  "Comment": "Yorum",

  // undo step names (the History panel lists them)
  "Blending Change": "Karıştırma Değişikliği", "Opacity Change": "Opaklık Değişikliği", "Fill Opacity Change": "Dolgu Opaklığı Değişikliği",
  "Unlock": "Kilidi Aç", "Show Only This Layer": "Yalnız Bu Katmanı Göster", "Show All Layers": "Tüm Katmanları Göster", "Hide Layer": "Katmanı Gizle",
  "Show Layer": "Katmanı Göster", "Enable Layer Mask": "Katman Maskesini Etkinleştir", "Disable Layer Mask": "Katman Maskesini Devre Dışı Bırak",
  "Load Selection": "Seçimi Yükle", "Rename Layer": "Katmanı Yeniden Adlandır", "Toggle Effect": "Efekti Aç/Kapat", "Toggle Effects": "Efektleri Aç/Kapat",
  "Add Layer Style": "Katman Stili Ekle", "Move Layers": "Katmanları Taşı", "Bring Forward": "Öne Getir", "Send Backward": "Geriye Gönder",
  "Color Tag": "Renk Etiketi", "Link Layers": "Katmanları Bağla", "Unlink Layers": "Katman Bağlarını Kopar", "Link Mask": "Maskeyi Bağla",
  "New Group": "Yeni Grup", "New Layer": "Yeni Katman", "Channel Name": "Kanal Adı", "Channel Visibility": "Kanal Görünürlüğü",
  "Save Selection": "Seçimi Kaydet", "New Channel": "Yeni Kanal", "Move": "Taşı", "Free Transform": "Serbest Dönüştürme",
  "Flip Horizontal": "Yatay Çevir", "Flip Vertical": "Dikey Çevir", "Mask Density": "Maske Yoğunluğu", "Mask Feather": "Maske Yumuşatma",
  "Invert Mask": "Maskeyi Ters Çevir", "Delete Layer Mask": "Katman Maskesini Sil", "Delete Vector Mask": "Vektör Maskesini Sil",
  "Fill Color": "Dolgu Rengi", "Shape Fill": "Şekil Dolgusu", "Shape Stroke": "Şekil Konturu", "Live Shape Properties": "Canlı Şekil Özellikleri",
  "Font Size": "Yazı Boyutu", "Text Color": "Yazı Rengi", "Edit Type": "Yazıyı Düzenle", "Resolve Comment": "Yorumu Çöz", "Reopen Comment": "Yorumu Yeniden Aç",
  "Smart Filter": "Akıllı Filtre", "Hide Smart Filter": "Akıllı Filtreyi Gizle", "Show Smart Filter": "Akıllı Filtreyi Göster",
  "Smart Filter Options": "Akıllı Filtre Seçenekleri", "Delete Smart Filter": "Akıllı Filtreyi Sil", "Show Smart Filters": "Akıllı Filtreleri Göster",
  "Hide Smart Filters": "Akıllı Filtreleri Gizle", "Brightness Adjustment": "Aydınlık Ayarı", "Curves Adjustment": "Eğriler Ayarı",
  "Levels Adjustment": "Düzeyler Ayarı", "Exposure Adjustment": "Pozlama Ayarı", "Hue Adjustment": "Ton Ayarı", "Saturation Adjustment": "Doygunluk Ayarı",
  "Vibrance Adjustment": "Canlılık Ayarı", "Contrast Adjustment": "Kontrast Ayarı", "Temperature Adjustment": "Sıcaklık Ayarı", "Tint Adjustment": "Renk Tonu Ayarı",
};

export default tr;
