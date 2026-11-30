`resizeHandle(el, options)`, bir öğeyi bir şeyi yeniden boyutlandıran, sürüklenebilir ve klavyeyle kullanılabilir bir
**ayırıcıya** çevirir: iki bölme arasındaki çubuk, kenar çubuğunun kenarı, tablo sütununun sınırı. Geçerli boyutu nasıl
okuyacağını ve yenisini nasıl uygulayacağını siz söylersiniz; işaretçi sürüklemesini, ok tuşlarını, sınırları ve
erişilebilirlik özniteliklerini o halleder.

## Ne zaman kullanılır

- Boyut değiştiren tutamak (genişlik, yükseklik, yüzdelik bölme): **resizeHandle()**.
- Hazır bileşen: bölme paneli ve tablo bileşenleri bu davranışı zaten kullanır.
- Bir öğeyi sürüklemek: `draggable()`; alan içinde değer seçmek: `track()`.

## Nasıl çalışır

Boyutun sahibi sizsiniz; tutamak yalnızca onu ister ve değişiklikleri bildirir. `value()` geçerli boyutu herhangi bir
birimde döndürür, `set(v, done)` yeni boyutu uygular (zaten `min` / `max` aralığına sıkıştırılmış); `done`,
sürükleme sırasında `false`, hareket bitince `true` olur (klavye adımı biten sayılır) ve kaydetmenin zamanı odur.

Çağrıda `role="separator"`, `aria-orientation` (varsayılan `inline` eksen için `"vertical"`, `block` için
`"horizontal"`), `min` / `max` verilmişse `aria-valuemin` / `aria-valuemax`, her değişiklikten sonra güncel tutulan
`aria-valuenow` ve öğede yoksa `tabindex="0"` ayarlar. Sürüklerken `is-dragging` sınıfını taşır.

- **İşaretçi**: basış hemen sürüklemeyi başlatır (eşik yok). Satır ekseninde (sağdan sola yazıda aynalanır) ya da blok
  ekseninde hareket, boyutu `mesafe × scale()` kadar değiştirir; Escape boyutu basıştaki haline geri koyar. Basış
  yayılmayı durdurur, tutamağa tıklama da (arkasındaki tablo başlığı sıralama yapmasın diye).
- **Klavye**: eksen boyunca ok tuşları `step` (varsayılan 16) kadar büyütür ya da küçültür, Shift `bigStep`'e (varsayılan
  4 × step) çıkarır; Page Up / Down `bigStep` kadar hareket ettirir; Home / End, tanımlıysa `min` / `max`'a atlar;
  Enter ya da çift tıklama, verilmişse `reset()` çağırır. Yatay oklar sağdan sola yazıda yer değiştirir.
- `axis` — `"inline"` (varsayılan) ya da `"block"` (yukarı / aşağı).
- `invert` — öğe satır başına doğru büyüyorsa verin (bitiş kenarındaki panel: ortaya doğru sürüklemek onu büyütür).
- `scale()` — piksel başına boyut birimi (varsayılan 1); yüzdelik bölmede `100 / kapsayıcı genişliği` döndürün.
- `onStart()` / `onEnd(cancelled)` — sürükleme yaşam döngüsü.

Dinleyicilerini kaldıran temizleme fonksiyonunu döndürür.

## Örnek

```tsx
import { resizeHandle } from "march/behaviors/resize-handle";

function Sidebar() {
  let $width = 240;
  return <div class="layout" style={`grid-template-columns: ${$width}px 6px 1fr`}>
    <aside>Navigation</aside>
    <span
      class="grip"
      aria-label="Resize sidebar"
      use:resizeHandle={[resizeHandle, {
        value: () => $width,
        set: (w, done) => { $width = w; if (done) localStorage.setItem("sidebar", String(w)); },
        min: 160,
        max: 480,
        reset: () => { $width = 240; },          // Enter or double click
      }]}
    />
    <main>Content</main>
  </div>;
}
```

## Sık yapılan hatalar

- `set` asenkronken `value()` içinde boyutu DOM'dan okumak: `value()` son `set`'in uyguladığını döndürmelidir.
- Her `set`'te kaydetmek: `done` bayrağını kullanın.
- Erişilebilir ad (`aria-label`) vermemek: ayırıcı odaklanabilirdir ve ada ihtiyacı vardır.
- `invert`'i yanlış tarafa koymak: içeriğe doğru sürüklemek büyütmek yerine küçültüyorsa `invert`'i çevirin.
