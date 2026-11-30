`Loader`, bütün bir alanın yükleniyor durumudur: büyük, dönen bir halka ve isteğe bağlı olarak altında bir satır metin
("Kullanıcılar yükleniyor…"); en az 14rem yüksekliğinde bir kutunun ortasında durur. Bir sayfanın, panelin ya da
kartın, veri gelince içeriğini göstereceği yere koyarsın. Satır içinde o içeriğin yerini tutar; `overlay` ile zaten
orada olan içeriğin (yenilenen bir tablo) üstüne yarı saydam bir perdeyle serilir. Aynı zamanda canlı bir bölgedir;
ekran okuyucular bir şeyin yüklendiğini duyar.

## Ne zaman kullanılır

- İçeriği henüz gelmemiş bir sayfa, sekme ya da panel: **Loader**.
- İçeriğin şekli belliyse (kart listesi, profil): **Skeleton** daha hızlı hissettirir, çünkü veri gelince hiçbir şey
  zıplamaz.
- Bir düğmenin, tablo hücresinin ya da metin satırının içinde küçük bir "meşgul" işareti: **Spinner** (ya da
  Button'ın kendi `loading` prop'u).
- Ne kadarının bittiğini gösteren çubuk (%40'taki bir yükleme): **Progress**.
- Uygulama başlamadan önce `index.html`'in statik ekranı: o `#m-boot`'tur ve **bootLoader** ile kaldırılır.
- `<Try>` altındaki async bileşen: Try zaten bir yükleniyor durumu gösterir; kendi metnini istiyorsan bir Loader'ı onun
  `loading` prop'una ver.

## Nasıl çalışır

`Loader` bir kez çalışır ve bir `<div class="m-loader" role="status" aria-live="polite">` döndürür. İçinde bir
`Spinner` (boyut `lg`, süs amaçlı, çünkü durumu Loader'ın kendisi bildirir) ve metin için bir `<span>` vardır.

- `text` verilirse span görünür (`.m-loader-text`). Verilmezse span görsel olarak gizlenir (`.m-sr-only`) ve içinde
  `label` ya da uygulamanın diline çevrilmiş "Loading" durur; ekran okuyucu yine duyar. Görünür mü gizli mi seçimi bir
  kez, Loader oluşturulurken yapılır; kelimelerin kendisi canlıdır (`text={$step}`).
- Loader kısa bir gecikmeden sonra (temanın `--m-dur` süresi) belirir. Hızlı biten bir istek onu daha görünmeden
  kaldırır; sayfa yanıp sönmez. `fade={false}` hemen gösterir.
- `overlay`, onu konumlandırılmış en yakın üst öğenin üstüne `position: absolute; inset: 0` ile yerleştirir. O
  kapsayıcıya `position: relative` ver; yoksa perde daha büyük bir alanı örter.
- Temizlenmesi gereken hiçbir şeye sahip değildir: zamanlayıcı yok, dinleyici yok. Kaldırmak (bir `<If>` yanlışa
  dönünce) yeterlidir.

## Prop'lar

- `text` — halkanın altındaki görünür metin; metin ya da erişimci. Verilmezse halkanın altında hiçbir şey görünmez.
- `label` — `text` yokken ekran okuyucu metni. Varsayılan "Loading" (çevrilir).
- `overlay` — `true`, konumlandırılmış en yakın kapsayıcıyı bir perdeyle (yüzey renginin %70'i) örter. Varsayılan
  `false`.
- `spinner` — `true` (varsayılan) hazır büyük Spinner; `false` halka yok (yalnız metin); bir düğüm (logon, bir
  animasyon) halkanın yerine çizilir ve yardımcı teknolojiden gizlenir.
- `color` — halka için tek bir tema renk belirteci (`"brand-orange"`, `"success"`). Varsayılan: temanın göstergesi
  (çok renkli temada birden çok renk).
- `fade` — `true` (varsayılan) gecikmeli belirme; `false` Loader'ı hemen gösterir.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { Loader } from "march/ui";
import { query } from "march/data";

function TeamPanel(props: { api: { team(o: { signal: AbortSignal }): Promise<{ id: string; name: string }[]> } }) {
  const team = query(({ signal }) => props.api.team({ signal }));
  // the section is the positioned container the overlay covers
  return <section class="team-panel" style="position: relative; min-height: 16rem">
    <If when={team.loading()}>
      {/* first load: the Loader takes the place of the list */}
      <Loader text="Loading the team…" />
      <Else>
        <For each={team() ?? []} key="id">{(m) => <p>{m().name}</p>}</For>
      </Else>
    </If>
    {/* a refetch: the old list stays visible under a scrim, without the delayed fade */}
    <If when={team.refreshing()}>
      <Loader overlay fade={false} label="Refreshing the team" />
    </If>
  </section>;
}
```

## Erişilebilirlik ve klavye

Kök `role="status"` ve `aria-live="polite"` taşır; Loader belirdiğinde metin, okuyucunun o an söylediğinden sonra
duyurulur. Halka `aria-hidden`'dır; yalnızca kelimeler okunur. Loader odaklanamaz ve klavye davranışı yoktur.
`overlay` ile alttaki içerik Tab sırasında kalır: yenilenirken kullanılmaması gerekiyorsa onu devre dışı bırak ya da
bölgeyi kendin `aria-busy` ile işaretle.

## Sık yapılan hatalar

- Konumlandırılmış bir kapsayıcı olmadan `overlay` kullanmak: perde bir sonraki konumlandırılmış üst öğeye, çoğu zaman
  bütün sayfaya yayılır. Örtmesi gereken öğeye `position: relative` ekle.
- `text`'in sonradan gizliden görünüre geçmesini beklemek: metin satırının görünürlüğü oluşturulurken belirlenir.
  `text`'i baştan ver (kelimeleri değişen bir erişimci olabilir).
- Düzeni belli bir içerik için Loader göstermek: sayfa zıplamasın diye Skeleton kullan.
- Loader'ın içine ya da yanına etiketli bir Spinner daha koymak: iki durum duyurulur. Biri yeter.
