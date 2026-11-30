`NetworkThrottle`, sayfanın yavaş ya da bozuk bir ağdaymış gibi davranmasını sağlayan bir paneldir; tarayıcı geliştirici
araçlarındaki "Network throttling" menüsünün aynısı, ama kendi uygulamanın içinde. Hazır bir ağ seçersin (Wi-Fi, 4G,
hızlı 3G, yavaş 3G, çevrimdışı) ya da gelen hızı, giden hızı ve gecikmeyi kendin ayarlarsın; o andan sonra `fetch()`,
`XMLHttpRequest` ve tembel modül yüklemeleri gerçek bir bağlantı gibi bekler ve damla damla akar. Bir gösterge hızı
gösterir, canlı bir şelale yavaşlattığı istekleri listeler. Geliştirme ve demo aracıdır: yükleniyor durumlarını, yeniden
denemeleri ve çevrimdışı davranışı masandan kalkmadan görmeni sağlar.

## Ne zaman kullanılır

- Senin ya da test edenlerin uygulamayı kötü bir bağlantıda denemek istediği bir araç, oyun alanı ya da ayar sayfası.
- Bir önizlemenin (IDE'nin canlı önizlemesi, bir dokümantasyon demosu) yavaş hissettirmesi ama ev sahibi sayfanın hızlı
  kalması gerekiyorsa: `scope` kullan.
- Üretimdeki bir uygulamanın sıradan kullanıcıları için değil, gerçek performansı ölçmek için de değil: yalnızca
  JavaScript'in `fetch` / `XMLHttpRequest` / `throttledImport` / `throttledLoad` yolundan geçenleri geciktirir.
  Tarayıcının kendi getirdiği görseller, stil dosyaları ve yazı tipleri yavaşlamaz.
- Panel olmadan istek yavaşlatmak için, panelin üzerine kurulduğu işlevleri kullan: `installThrottle()` ve
  `setThrottle()`.

## Nasıl çalışır

Bileşen bir kez çalışır. Oluşturulurken `installThrottle()` çağırır (`fetch` ve `XMLHttpRequest` sarılır; panel
kalkınca sarma geri alınır) ve `onThrottle()` ile sınırlayıcıya abone olur. Bir ağ seçmek `setThrottle()` çağırır; bu,
pencere genelinde paylaşılan durumdur, yani ikinci bir panel ya da `setThrottle()`'ı kendisi çağıran kod uyumlu kalır.
Panelin güncellemeleri toplu yapılır (en fazla 40 ms'de bir, bir istek beklerken 200 ms'de bir); hızlı bir akış her
parça için paneli yeniden çizmez.

Yavaşlatılan bir istek şunu yapar: `latency` artı gövdesinin giden hızda gerektirdiği süre kadar bekler; sonra yanıt
gövdesi gelen hızda 8 KB'lık parçalarla akar. Ağ çevrimdışıysa istek, bağlantı kopmuş gibi `TypeError` ile başarısız
olur. Özel bölümde bir kaydırıcıyı oynatmak o değeri ayarlar, `offline`'ı kapatır ve hazır ayar çipleri buna uyar:
sayılar bir hazır ayarla tam eşleşirse o çip basılı olur, yoksa "Özel" çipi.

Kaydırıcılar 20 kb/s ile 100 Mb/s arasında logaritmik ölçektedir; en sağ "Limit yok"tur. Gecikme 0 ile 3000 ms
arasındadır.

## Prop'lar

- `scope` — hangi çağrıların yavaşlayacağını seçen `(stack) => boolean` işlevi (bkz. `setThrottleScope`). Varsayılan:
  bütün sayfa. Kapsam panel var olduğu sürece geçerlidir; panel kalkınca öncekisi geri konur.
- `value` — `NetProfile` tutan bir sinyal; iki yönlü eşit tutulur: başka yerden yapılan `setThrottle()` çağrılarını izler,
  sinyali değiştirmek de ağı değiştirir. Panel başlarken sinyalde ya da genel durumda bir
  sınır varsa sinyalin değeri uygulanır.
- `onChange` — kullanıcı bir ağ seçtikten ya da kaydırıcıyı oynattıktan sonra yeni `NetProfile` ile çağrılır.
- `presets` — çip olarak gösterilen ağlar, `NetPreset[]` (`{ id, label, profile }`). Varsayılan: `NET_PRESETS`. Getter
  kabul eder.
- `gauge` — `false` hız kadranını gizler. Varsayılan `true`.
- `custom` — `false` üç kaydırıcıyı (Gelen, Giden, Gecikme) gizler. Varsayılan `true`.
- `requests` — `false` şelaleyi gizler. Varsayılan `true`.
- `max` — şelalenin listelediği istek sayısı (en yeni üstte). Varsayılan 8.
- `label` — grubun erişilebilir adı. Varsayılan "Network speed" (çevrilir).
- `class` — kök `.m-nt` öğesine ek sınıf.

## Örnek

```tsx
import { NetworkThrottle, NET_PRESETS, type NetProfile } from "march/ui";
import { signal } from "march";

function DevTools() {
  // Keep the chosen network in a signal so the app can show it elsewhere
  const net = signal<NetProfile>({});
  // Only offer mobile networks
  const mobile = NET_PRESETS.filter((p) => p.id !== "wifi" && p.id !== "none");
  return <aside>
    <NetworkThrottle value={net} presets={mobile} max={5}
      onChange={(p) => console.log("network:", p)} />
    <p>{net().offline ? "Offline mode" : "Online"}</p>
  </aside>;
}

// A preview drawn from blob: modules is slowed; the page around it is not
const preview = <NetworkThrottle scope={(stack) => /blob:/.test(stack)} requests={false} />;
```

## Erişilebilirlik ve klavye

Kök, `label` ile adlandırılmış bir `role="group"`'tur. Ağlar basılı durumlu aç/kapa çipleridir (Tab ve Boşluk ya da
Enter); üç kaydırıcının adı ve okunan değerleri vardır ("1.4 Mb/s", "No limit", "300 ms") ve ok tuşlarıyla kullanılır.
Gösterge süstür (`aria-hidden`): sayıları yanında metin olarak yazılır. İstek listesindeki temizle düğmesinin adı var.

## Sık yapılan hatalar

- Farklı `scope`'larla birkaç panel bağlamak: kapsam tek bir genel değerdir; en son bağlanan kazanır ve her biri
  kalkarken önceki değeri geri koyar.
- Panelin görselleri ya da CSS'i yavaşlatmasını beklemek: yalnızca betikle yapılan istekler kapsanır.
- Kendi `presets` etiketlerinin çevrileceğini sanmak: yerleşik etiketler çevrilmiş gösterilen İngilizce kaynak metindir;
  kendi listendeki etiket yazdığın gibi gösterilir.
- Yayına çıkan bir sayfada bırakmak: panel var olduğu sürece sayfanın `fetch`'ini sarar.
