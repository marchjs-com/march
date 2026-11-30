`Splitter` iki bölmeyi yan yana (ya da alt alta) koyar; aralarında, kullanıcının bir bölmeye daha çok, öbürüne daha az
yer vermek için sürüklediği bir tutamaç vardır: dosya listesi ve önizleme, e-posta listesi ve açık ileti, kod ve
çıktısı. Bölmeler Splitter'ın kutusunu yüzdeyle paylaşır, her biri kaybolmasın diye en küçük bir payı korur ve tutamaç
klavyeyle de çalışır. Sağdan sola bir sayfada baş bölme sağdadır ve sürükleme kullanıcının gördüğünü izler.

## Ne zaman kullanılır

- Tek bir kutuyu paylaşan ve dengesini kullanıcının değiştirebileceği iki alan: **Splitter**.
- Yanındaki serbest akan içerikle birlikte kendi genişliği olan tek bir panel (kenar çubuğu): kenar çubuğunun kenarına
  bir **ResizeHandle**; böylece boyut px cinsinden olur, sayfanın geri kalanı akar.
- İkiden fazla bölme, bölmelerde sekmeler, yeri değiştirilebilen paneller: **DockLayout**.
- Boyutlandırma olmadan solda liste, sağda ayrıntı: **ListDetail**.

## Nasıl çalışır

`Splitter` üç hücreli bir ızgara çizer: baş bölme, tutamaç, son bölme. İlk bölmenin payı iç bir sinyalde, 0 ile 1
arasında bir sayı olarak durur ve köke `--m-split` CSS değişkeni olarak yazılır; ikinci bölme kalanı alır. Sürükleme ya
da tuş yalnızca bu değişkeni değiştirir; bölmeler asla yeniden oluşturulmaz, durumları (kaydırma konumu, girdiler,
çalışan bileşenler) korunur.

Pay her zaman `min` ile `1 − min` arasında kalır: dışına çıkan bir sürükleme ya da değer sıkıştırılır, ilk pay da
(`initial={0.1}` ve `min={0.2}` ile 0.2'den başlar). Tutamaç, bölmelerin arasına (`between`) yerleştirilmiş ve yüzdeyle
çalışan bir `ResizeHandle`'dır: ok tuşları %5, Shift + ok ve Page Up / Down %20 taşır, Home / End sınırlara atlar, Enter
ve çift tıklama `initial`'a döner (verilmezse 0.5). Sürüklerken kök `is-dragging` taşır ve metin seçimi kapalıdır.

Splitter iki şekilde kullanılabilir. **Denetimsiz**: `initial` ver, bilmek istersen `onChange` da. **Dışarıdan
denetimli**: `value` ver (sinyal ya da erişimci); değişince Splitter ona gider (sıkıştırılarak). Kullanıcının
hareketleri payı yine hemen değiştirir ve `onChange(share)` çağırır; payı orada kendi sinyaline geri yaz. `value`
üzerinden gelen değişiklik `onChange` çağırmaz.

Kökün çerçevesi, yuvarlak köşeleri ve 12 rem en küçük yüksekliği vardır; tam boy yerleşimlerde ona bir yükseklik ver (ya
da yüksekliği olan bir flex/grid hücresine koy). Her bölme kendi içinde kayar (`overflow: auto`).

## Prop'lar

- `start` — ilk bölme (soldan sağa sayfada sol, sağdan sola sayfada sağ; dikeyde üst). Herhangi bir düğüm. Bir kez
  okunur.
- `end` — ikinci bölme. Bir kez okunur.
- `initial` — ilk bölmenin başlangıç payı, 0–1. Varsayılan `0.5`. Enter / çift tıklamanın hedefi de budur.
- `value` — ilk bölmenin dışarıdan gelen payı, 0–1; sayı ya da erişimci. Canlıdır.
- `onChange` — `(share) => void`; kullanıcı her sürüklediğinde, adım attığında ya da sıfırladığında yeni payla çağrılır.
- `orientation` — `"horizontal"` (varsayılan, yan yana) ya da `"vertical"` (alt alta, tutamaçta ↑ ↓). Bir kez okunur.
- `min` — her iki bölmenin en küçük payı, varsayılan `0.15`. 0.5'in altında tut. Bir kez okunur.
- `label` — tutamacın erişilebilir adı, varsayılan çevrilmiş "Resize" ("Boyutlandır"). Neyi ayırdığını söyle: "Dosya
  listesini boyutlandır".
- `handle` — `true` (varsayılan): üzerine gelince, odakta ve sürüklerken parlayan ince bir çizgi. `false`: bölmeler
  sabittir, düz bir ayırıcı çizgi çizilir (sürüklenecek ya da odaklanacak bir şey yok). Bir düğüm: çizginin üstüne
  çizilen kendi tutamacın (`moreVertical` gibi bir ikon).
- `class` — kök `.m-splitter`'a eklenen sınıflar. Parçalar: `.m-split-pane`, `.m-split-handle`, `.m-split-grip`.
- `m:color` (ortak prop) — tutamaç çizgisinin ve işaretinin rengi.

## Olaylar

Tek olay `onChange(share)`'dir.

## Örnek

```tsx
import { Splitter } from "march/ui";

function MailView(props: { list: unknown; message: unknown }) {
  // the saved share is the starting point; every user change is kept for next time
  let $share = Number(localStorage.getItem("mail-split")) || 0.35;
  return <div style={{ height: "100%" }}>
    <Splitter
      start={props.list}
      end={props.message}
      value={$share}
      onChange={(s) => { $share = s; localStorage.setItem("mail-split", String(s)); }}
      initial={0.35}
      min={0.2}
      label="Resize the message list"
    />
  </div>;
}
```

Alt alta, sabit bölünmüş:

```tsx
<Splitter orientation="vertical" start={<Editor />} end={<Console />} initial={0.7} handle={false} />
```

## Erişilebilirlik ve klavye

Tutamaç, `aria-orientation` ile yüzde cinsinden `aria-valuenow`, `aria-valuemin`, `aria-valuemax` taşıyan, adı `label`
olan, odaklanabilir bir `role="separator"`'dır. Odaktaki tutamaçta tuşlar: ← → (dikeyde ↑ ↓, RTL'de aynalanır) %5,
Shift + ok ya da Page Up / Down %20, Home / End sınırlara, Enter `initial`'a döner, sürüklerken Escape payı geri
getirir. `handle={false}` ile ayırıcı, odaklanamayan bir separator'dır.

## Sık yapılan hatalar

- `value` verip `onChange`'i yok saymak: tutamaç yine hareket eder, ama senin sinyalin eski sayıda kalır ve sinyal bir
  sonraki değiştiğinde bölme geri sıçrar.
- `start` / `end`'in sonradan bir sinyalle yer değiştireceğini sanmak: bir kez okunurlar; içeriği bölmenin içinde
  değiştir.
- `min={0.6}` vermek: iki bölme birden %60 alamaz; `min`'i 0.5'in altında tut.
- Yüzde yazmak (`initial={35}`): paylar kesirdir, 0.35.
