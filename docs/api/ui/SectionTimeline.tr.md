`SectionTimeline`, uzun bir sayfanın her bölümü için bir nokta taşıyan bir sütun (ya da satır) çizer: bir belge
makalesi, bir tanıtım sayfası, uzun bir ayarlar formu. Okuyucu kaydırdıkça onu izler: okunan bölüm tam renkli, geride
kalanlar açık, öndekiler renksizdir. Bir noktaya basmak o bölüme kaydırır. İmlecin ya da odaktaki noktanın yakınında
bir dock gibi büyür: noktalar aralanır ve büyür, adları yanlarında açılır; böylece biri bakana kadar çubuk minicik
kalır. `hash` ile adres okumayı izler (`#pricing`) ve paylaşılan bir bağlantı o bölümde açılır.

## Ne zaman kullanılır

- Kullanıcının kaydırarak ve atlayarak gezdiği, adlı bölümleri olan uzun bir sayfa: **SectionTimeline**.
- Bölüm başlıklarının hep görünür olduğu bir içindekiler: bir bağlantı listesi ya da **NavMenu** benzeri bir kenar
  çubuğu.
- Tek sayfanın bölümleri değil, ayrı sayfalar: **Tabs**, **Breadcrumbs** ya da **NavMenu**.
- Bir karuselin birkaç slaytı: **PageDots**.
- Kullanıcının sırayla tamamladığı iş adımları: **Steps** / **Stepper**.

## Nasıl çalışır

SectionTimeline bir kez çalışır ve `<nav><div class="m-stl-rail"><ol>…</ol></div></nav>` çizer; `fixed` ile
`document.body`'ye bir `Portal` ile taşınır, ekranın bitiş kenarına (dikey) ya da altına (yatay) yerleşir.

- **Öğeler.** Sayfa sırasıyla `{ label, target, slug?, placeholder? }`. `target` bölümün kendisidir: bir öğe, bir CSS
  seçici ya da bölüm henüz çizilmemişken `null` döndürebilen bir getter. `slug` varsa nokta `#slug`'a giden bir
  bağlantıdır; yoksa düğmedir.
- **Okumayı izleme.** `root`'un (ya da pencerenin) `scroll` ve `resize` olaylarını dinler; her karede bir kez, başı
  okuma çizgisini geçmiş son bölümü bulur: kutunun yüksekliğinin (`axis="x"` ise genişliğinin) `line` oranı
  (varsayılan `0.33`). Bu sıra geçerli olur; ilk bölümün üstündeyken `-1`'dir. Her değişiklik `onChange(index)`
  çağırır.
- **Atlama.** Basınca bölüm hemen geçerli işaretlenir, sonra kutunun başından `offset` px (varsayılan 80; yapışkan
  başlık payı) uzakta duracak biçimde kaydırılır; `smooth={false}` ya da azaltılmış hareket yoksa yumuşak. Üstteki
  içerik hâlâ gelip bölümü itiyorsa, yerinde kalana kadar yeniden kaydırır.
- **Tembel bölümler.** Henüz çizilmemiş bir bölüme `placeholder`'ı üzerinden ulaşılır (örneğin tembel bir parçanın
  yuvası): zaman çizgisi yüklensin diye yuvaya kaydırır, bekler, sonra bölüme kaydırır.
- **Hash.** `hash` ile geçerli bölümün `#slug`'ı `history.replaceState` ile yazılır (her bölüm için geçmiş kaydı
  açılmaz); adres zaten bir slug söylüyorsa sayfa çizilince oraya kaydırılır.
- **Hareket.** `wave`, eski ile yeni bölüm arasındaki noktaları sırayla renklendirir (toplam varsayılan 480 ms, hepsi
  birden için `false`). `intro`, okuyucu ilk bölüme ilk kez ulaşınca büyüteci bir kez tüm noktaların üstünden geçirir;
  yeni gelen adları görür. İkisi de azaltılmış harekette atlanır.
- **Temizlik.** Sahibi atılınca kaydırma ve boyut dinleyicileri ve büyüteç kaldırılır.

## Prop'lar

- `items` — sayfa sırasıyla bölümler (dizi ya da erişimci). Zorunlu.
- `orientation` — `"vertical"` (varsayılan) sütun ya da `"horizontal"` satır.
- `axis` — sayfanın ya da `root`'un kaydığı yön: `"y"` (varsayılan) ya da `"x"`; her yön her eksenle çalışır.
- `fixed` — ekran kenarına sabitler. Varsayılan `false` (yerinde durur).
- `root` — kayan öğe (ya da getter); varsayılan sayfa.
- `magnify` — `false` dock büyütecini kapatır. Varsayılan `true`.
- `reach` — büyütecin erimi, px. Varsayılan `130`.
- `grow` — tam büyümüş noktanın aldığı ek yer, px. Varsayılan `28`.
- `intro` — ilk bölüme ulaşınca büyüteci bir kez gezdirir. Varsayılan `false`.
- `hash` — `#slug`'ı adreste tutar, adresin söylediği bölümde açar. Varsayılan `false`.
- `offset` — kaydırılan bölümün önünde bırakılan pay, px. Varsayılan `80`.
- `line` — okuma çizgisi, kutunun oranı olarak. Varsayılan `0.33`.
- `smooth` — basınca yumuşak kaydırma. Varsayılan `true`.
- `wave` — renk dalgasının süresi (ms) ya da `false`. Varsayılan `480`.
- `onChange` — `(index) => void`, okunan bölüm değişti (ilkinin üstünde `-1`).
- `labels` — `{ group? }`: `<nav>`'ın adı. Varsayılan "Sections" (çevrilir: "Bölümler").
- `label` — `(item, index) => content`: noktanın yanındaki ad için kendi içeriğin.
- `class` — `<nav>`'a eklenen sınıf. Nokta rengi `m:color`'dan gelir; `--m-stl-step`, `--m-stl-c` ve `--m-stl-past`
  CSS belirteçleri aralığı ve renkleri ince ayarlar.

## Örnek

```tsx
import { SectionTimeline } from "march/ui";

function Guide() {
  let $read = -1;
  return <article>
    <SectionTimeline fixed hash intro onChange={(i) => { $read = i; }} items={[
      { label: "Install", target: "#install", slug: "install" },
      { label: "First component", target: "#first", slug: "first" },
      // drawn later by a lazy part: reached through its slot
      { label: "Deploy", target: () => document.getElementById("deploy"), slug: "deploy",
        placeholder: () => document.getElementById("deploy-slot") },
    ]} />
    <section id="install">…</section>
    <section id="first">…</section>
    <div id="deploy-slot"><DeploySection /></div>
    <p>{$read + 1} of 3 sections read</p>
  </article>;
}
```

## Erişilebilirlik ve klavye

"Sections" adlı bir `nav`; içinde her biri kendi etiketiyle adlandırılmış bağlantılardan (`slug` ile) ya da
düğmelerden oluşan sıralı bir liste. Okunan bölüm `aria-current="location"` taşır ve Tab sırasındaki tek duraktır
(hiçbir bölüme ulaşılmadan önce ilk nokta). Sütunda ↑ / ↓, satırda ← / → (sağdan sola yazıda yansır) odağı noktalar
arasında taşır; Home ve End ilke ve sona gider; Enter ya da tıklama kaydırır. Bir noktaya odaklanmak çevresini büyütür
ve adını gösterir; nokta adı zaten taşıdığı için görünen adlar `aria-hidden`'dır. Azaltılmış harekette büyüteç
hareketsiz belirir, kaydırma anında olur.

## Sık yapılan hatalar

- Sonradan çizilen bir bölüme `placeholder` vermeden seçici vermek: bölüm var olana kadar nokta ona ulaşamaz. Tembel
  parçalar için getter ve `placeholder` kullan.
- Bölümleri sayfa sırasıyla vermemek: geçerli bölüm, başı çizgiyi geçen son bölümdür; sıra önemlidir.
- 80px'ten uzun yapışkan bir başlığın atlamadan sonra bölümü örtmesi: `offset`'i büyüt.
- Boşluk ya da `#` içeren slug'lar: harf, rakam ve `-` kullan; `#`'yi zaman çizgisi kendisi ekler.
- Kayan bir panelin içinde `root` vermeden kullanmak: paneli değil pencereyi izler.
