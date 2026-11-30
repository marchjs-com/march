`UpdateBanner`, uygulamanızı günlerce açık tutan kişilere yeni bir sürümün yayınlandığını söyler. Küçük bir metin dosyasını
sessizce denetler; içeriği değişince **Yenile** düğmeli yüzen bir bildirim çıkar ("A new version is available"). Bu olmadan
uzun yaşayan bir sekme, biri yenilemeyi akıl edene kadar eski kodu çalıştırır.

## Ne zaman kullanılır

- İnsanların açık bıraktığı tek sayfalı uygulama (panolar, yönetim araçları, editörler): uygulama kabuğuna bir tane
  `<UpdateBanner />` koyun.
- `march build` `build.txt`'yi sizin için yazar: çıktı her değiştiğinde değişen kısa bir kimlik (service worker'ın sürümü),
  yazdığı `_headers` ile `Cache-Control: no-cache` olarak sunulur. Kendi kimliğinizi (commit özeti, sürüm adı) kullanmak
  için `public/` içine bir `build.txt` koyun; o kazanır. Başka bir yolla derliyorsanız dosyayı dağıtımınız yazar.
- Başka bir şey hakkında mesaj göstermek: `Alert` ya da `toast` kullanın. Bu bileşen yalnızca "yeni dağıtım" içindir.
- Sormadan otomatik güncellemek: kullanmayın; yalnız bilgi verir ve ne zaman yenileyeceğini kişiye bırakır.

## Nasıl çalışır

`UpdateBanner` bir kez çalışır ve bildirimi yalnız gerektiğinde çizen bir fonksiyon döndürür. Oluşturulunca:

1. `url`'i çeker (varsayılan `"/build.txt"`, `cache: "no-store"` ile; tarayıcı önbellekten yanıtlayamaz) ve metni **taban
   değer** olarak hatırlar: bu sekmenin çalıştırdığı sürüm;
2. denetimi her `every` dakikada (varsayılan 5; en az 0,1) ve sekme yeniden görünür olduğunda tekrarlar;
3. sonraki bir yanıt boş değilse ve tabandan farklıysa sayfayı eskimiş işaretler ve bandı gösterir.

Başarısız istek, OK olmayan durum ya da çevrimdışılık yok sayılır ve sonraki turda yeniden denenir; hiç hata göstermez.
Denetim arka plan yükü olarak bildirilir; bu yüzden genel yükleme göstergesi onun için yanıp sönmez. Eskidiğinde yoklamayı
bırakır. Zamanlayıcı ve görünürlük dinleyicisi sahiple birlikte (bileşen yok edilince) kaldırılır.

Bant bir `Alert`'tir (nötr ton, simgesiz, kapatılabilir); birincil küçük bir Button'la yüzen hap olarak çizilir. **x** onu
sayfanın kalan ömrü boyunca gizler; Yenile düğmesi `onReload`'u, yoksa `location.reload()`'u çağırır.

## Prop'lar

- `url` — derleme kimliğinin durduğu yer (varsayılan `"/build.txt"`). Gövdesi her dağıtımda değişen herhangi bir metin dosyası
  ya da uç nokta.
- `every` — denetimler arası dakika (varsayılan `5`, en az `0.1`).
- `text` — mesaj (varsayılan "A new version is available"). Metin ya da fonksiyon; varsayılan `t` ile çevrilir.
- `reloadText` — düğme etiketi (varsayılan "Reload").
- `onReload` — düğmenin sayfayı yenilemek yerine yaptığı iş; örneğin önce taslağı kaydetmek.
- `class` — banda eklenen sınıflar.

## Örnek

```tsx
import { UpdateBanner } from "march/ui";

export function App(props: { children?: unknown }) {
  return <>
    {props.children}
    <UpdateBanner
      every={2}
      text="A new version of the console is ready."
      onReload={async () => {
        await saveDraftsToStorage();
        location.reload();
      }}
    />
  </>;
}
```

## Erişilebilirlik ve klavye

Bant bir durum bölgesidir (nazik); ekran okuyucu belirdiğinde mesajı kesintiye uğratmadan duyurur. Yenile ve kapat düğmeleri Tab sırasındaki sıradan
düğmelerdir. Uygulama kendiliğinden yenilenmediği için kullanıcı çalışırken altından hiçbir şey kaymaz.

## Sık yapılan hatalar

- `build.txt` yok (`march build` ile derlenmemiş bir uygulama ya da hiç değişmeyen bir `public/build.txt`): bant hiç
  görünmez. `march build` yazsın ya da kendi kimliğinizi her sürümde değiştirin.
- Bir CDN'in uzun süre önbelleğe aldığı dosya: denetim eski değeri görür; kısa önbellekle ya da önbelleksiz sunun.
- Birçok kez çizilen sayfaya koymak: her örnek ayrı yoklar; uygulama kabuğunda bir tane tutun.
- Yeni sürüm sekme yüklenmeden önce yayınlandıysa bandın çıkmasını beklemek: taban, bu sekmenin okuduğu ilk değerdir; o sekme
  zaten günceldir.
