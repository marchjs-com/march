`Debugger`, **hata ayıklayıcının paneli**dir: kontroller (Başlat, Devam, Üstünden / İçine / Dışına adım, Geri adım,
Durdur), programın *nerede* ve *neden* durduğunu söyleyen bir satır, kaydın zaman çizelgesi ve İzlenenler, Kapsam, Çağrı
yığını, Kesme noktaları ve Çıktı bölümleri. Bir `DebugSession`'ı (`createDebugSession` ile üretilir) gösterir ve yönetir;
kodunu kendisi çalıştırmaz.

## Ne zaman kullanılır

- Birinin kod çalıştırıp incelediği sayfa içi bir oyun alanı, IDE ya da eğitim yapıyorsan: `Debugger`'ı bir `CodeEditor`
  ile eşle (kesme noktaları panelde değil, düzenleyicinin oluğunda (gutter) konur).
- March IDE kabuğunu kullanıyorsan: `debuggerPlugin()` bu paneli, oluğu ve F5 / F8 / F10 / F11 tuşlarını zaten bir araya
  getirir. Bileşeni yalnızca özel bir yerleşim için doğrudan kullan.
- Adımlama olmadan düz günlük ya da konsol için **Terminal** kullan.

## Nasıl çalışır

Sayfa kendini donduramaz, bu yüzden kod duraklatılmaz. Kod *enstrümante edilir* (her deyimin önüne bir çağrı yazılır),
normal hızda çalışır ve her adımı bir kayıt tutan oturuma bildirir. Panel bu kaydın tek bir adımını gösterir: neredeyiz,
kapsamdaki adlar ve **o adımdaki** değerleri, çağrı yığını ve o ana kadar yazılan konsol çıktısı. Kontroller kayıtta
gezinir; kayıtta başka durak kalmayınca oturum bekler ve kodun ulaştığı bir sonraki durakta durur (örneğin önizlemede bir
tıklamadan sonra).

- Oturum vermezsen panel kendine boş bir oturum üretir; ama neredeyse her zaman bir tane verirsin ki düzenleyici ve panel
  aynı oturumu paylaşsın.
- Durum satırı bir nokta, durma nedenini (kesme noktası, `debugger;` deyimi, hata, giriş ya da düz duraklama) ve
  `onReveal`'ı çağıran `fonksiyon · dosya:satır` düğmesini gösterir.
- Zaman çizelgesi (kaydırıcı) kayıtta birden çok adım olunca görünür; sürüklemek zamanda ileri geri götürür.
- Bölümler, sayaç rozetli (İzlenenler, Kesme noktaları, Çıktı) Disclosure bloklarıdır. Açık/kapalı durumu panel yaşadığı
  sürece hatırlanır. Varsayılan yerleşimde İzlenenler Kapsam'ın, Kesme noktaları Çağrı yığınının yanındadır; her çift,
  ayracı sürüklenebilen bir Splitter içindedir; Çıktı kendi satırındadır.
- Değerler JsonView ile çizilir: sinyal `signal → 3`, fonksiyon `ƒ ad()`, element `<div#id>`, tanımı henüz çalışmamış ad
  `‹not yet defined›` olarak görünür.
- Çağrı yığınında bir çerçeve seçmek Kapsam'ı ve düzenleyicide yanan satırı o çerçeveye taşır.
- Altbilgide üç anahtar vardır: Hatalarda dur, Girişte dur, Kesme noktaları açık.

## Prop'lar

- `session`: gösterilecek ve yönetilecek `DebugSession`. Varsayılan: kendine ait boş bir oturum.
- `onStart`: bir çalışmayı başlatır (boştayken) ya da yeniden başlatır (çalışırken). Ana uygulama enstrümante kodu derler ve
  `session.begin(metas)` çağırır. `onStart` yoksa Başlat / Yeniden başlat düğmesi de yoktur.
- `onStop`: çalışmayı bitirir. Varsayılan: `session.end()`. Kodu hata ayıklayıcı çağrıları olmadan yeniden derlemek için
  kendi işlevini ver.
- `onReveal(file, line)`: bir çerçeveye, kesme noktasına ya da çıktı satırına basıldı; düzenleyicinde o dosyayı o satırda göster.
- `sections`: hangi bölümler, hangi sırayla. Değerler: `"watch" | "scope" | "stack" | "breakpoints" | "output"`. Varsayılan:
  beşi de. Sinyal alır.
- `layout`: bölüm satırları; bir satır tek bölüm adı ya da yan yana gösterilen `[a, b]` çiftidir. Varsayılan
  `[["watch","scope"],["breakpoints","stack"],"output"]`. `sections` içinde olup düzende adı geçmeyen bölüm kendi satırını
  alır; `sections` içinde olmayan ad atlanır.
- `open`: başta açık bölümler. Varsayılan: hepsi.
- `outputLines` (varsayılan `4`): Çıktı'da görünen satır sayısı; kutu kayar ve en yeni satırı görünür tutar.
- `timeline` (varsayılan `true`): zaman çizelgesi kaydırıcısını göster. Sinyal alır.
- `options` (varsayılan `true`): altbilgideki anahtarları göster. Sinyal alır.
- `depth` (varsayılan `0`): bir değerin başta ne kadar derin açılacağı (0: kapalı).
- `icons`: düğme başına kendi ikonun: `start`, `restart`, `resume`, `over`, `into`, `out`, `back`, `stop`. `false` ikonu
  gizler (ipucu kalır).
- `labels`: her etiket için kendi metnin (`title`, `start`, `watch`, `noBreakpoints`, ...). Varsayılanlar İngilizcedir ve
  March i18n ile çevrilir.
- `class`: köke (`m-dbg`) eklenen sınıflar.

Düğmeler ipucunda tuşunu gösterir: Başlat F5, Yeniden başlat Ctrl+Shift+F5, Devam F8, Üstünden adım F10, İçine adım F11,
Dışına adım Shift+F11, Durdur Shift+F5. Panelin kendisi bu tuşları bağlamaz; `debuggerPlugin` bağlar.

## Olaylar

Yukarıdaki `onStart`, `onStop` ve `onReveal` panelin tek geri çağrımlarıdır. Geri kalan her şey (kesme noktaları,
izlenenler, adımlama) oturumda olur; oturumun sinyallerini okuyarak ona abone olabilirsin.

## Örnek

```tsx
import { Debugger, CodeEditor, createDebugSession } from "march/ui";

const session = createDebugSession({ persist: "my-ide.debug" });

function DebugLab(props: { build: (code: string) => Promise<{ metas: any[]; run: () => void }> }) {
  let $code = "function add(a, b) {\n  return a + b;\n}\nconsole.log(add(2, 3));";
  let $revealed = 0;
  const start = async () => {
    const out = await props.build($code);
    session.begin(out.metas);
    out.run();
  };
  return <div class="lab">
    <CodeEditor lineNumbers bind:value={$code}
      lineMarks={() => session.breakpoints().map((b) => ({ line: b.line, kind: b.condition ? "conditional" : "breakpoint" }))}
      activeLine={() => session.litLine("main.ts")}
      onGutter={(line) => session.toggleBreakpoint("main.ts", line)} />
    <Debugger session={session} onStart={start} onReveal={(_file, line) => { $revealed = line; }}
      layout={["watch", "scope", ["breakpoints", "stack"], "output"]} outputLines={6} />
    <p>Last revealed line: {$revealed}</p>
  </div>;
}
```

## Erişilebilirlik ve klavye

Kök, adı `labels.title` olan bir `section`'dır. Kontroller, kısayolu da içeren erişilebilir etiketli ikon düğmeleridir;
kullanılamayanlar devre dışıdır (Devam ve adım düğmeleri yalnızca durmuşken, Durdur yalnızca bir çalışma sürerken etkindir). Durum satırı kibar bir canlı bölgedir; ekran
okuyucu "Paused on breakpoint" der. Zaman çizelgesi etiketli bir kaydırıcıdır ve değer metni "adım n / toplam"dır.
İzlenenler ve Kesme noktaları satırlarında etiketli girişler ve bir Kaldır düğmesi vardır.

## Sık yapılan hatalar

- Panelde bir satır numarasına tıklayınca kesme noktası konmasını beklemek: kesme noktaları düzenleyicinin oluğunda
  (`CodeEditor`'ün `lineNumbers`, `lineMarks`, `onGutter` prop'ları) konur, panelde listelenir.
- `onStart` vermemek: panelde Başlat düğmesi olmaz ve hiçbir şey çalışma başlatmaz.
- Panele ve oluğa iki farklı oturum vermek: işaretler ve yanan satır birbirini tutmaz.
- `‹not yet defined›` diyen bir izleme bozuk değildir: o adda tanım, bu adımda henüz çalışmamıştır.
- "Duraklatılmışken" sayfanın donmasını beklemek. Kod çalışmaya devam eder; sen kayda bakarsın.
