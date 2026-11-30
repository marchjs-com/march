`PullToRefresh`, üst kenarı aşağı çekilince içeriğini yeniden yükleyen bir kaydırma alanıdır; mobil akışlardan ve gelen
kutularından tanıdığın hareket. Liste en üstteyken aşağı sürüklemek (parmakla, kalemle ya da fareyle) içeriği parmakla
birlikte indirir ve yuvarlak bir göstergeyi aşağı getirir; eşik geçilince gösterge "Bırakınca yenilenir" der,
bırakınca senin `onRefresh` fonksiyonun çalışır ve gösterge döner. Döndürülen söz (promise) sonuçlanınca içerik yerine
yaylanır. Klavye ve ekran okuyucu kullananlar aynı yenilemeyi, odak alınca beliren bir "Refresh" düğmesiyle yapar.

## Ne zaman kullanılır

- Dokunmatik ekranda en yeni öğeleri üstten gelen bir akış, gelen kutusu ya da liste: **PullToRefresh**.
- Altta daha fazlasını yükleyen liste (sonsuz kaydırma): bu başka bir kalıptır; sona bir görünürlük tetikleyicisi ya
  da "Daha fazla yükle" **Button**'ı koy.
- Kendiliğinden yenilenmesi gereken veri: yoklamalı (polling) bir `query` ya da bir kanal; çekmek "şimdi bak"
  içindir.
- Masaüstü sayfa: araç çubuğundaki görünür bir yenile **Button**'ı ya da **IconButton**'ı çekme hareketinden daha
  açıktır; ikisini birlikte tutabilirsin.

## Nasıl çalışır

`PullToRefresh` kaydırma alanının **kendisi** olan bir `<div class="m-ptr">` döndürür (`overflow-y: auto`,
`block-size: 100%`); bu yüzden yüksekliğini üst öğesinden alması gerekir. İçinde gösterge, klavye düğmesi, gizli bir
canlı bölge ve alt öğelerini taşıyan `.m-ptr-content` vardır.

- Hareket, dikey eksende swipe davranışından gelir. Çekme yalnızca alan en üste kaydırılmışken, `disabled` değilken ve
  bir yenileme sürmüyorken başlar; girdilerde, textarea'larda, select'lerde ve düzenlenebilir içerikte başlayan
  basışlar yok sayılır. Alan aşağı kaydırılmışken `touch-action` tarayıcının normal kaydırmasına izin verir.
- İçerik `threshold`'a kadar parmak mesafesinin yarısı kadar (1:2 direnç), sonra lastik bant gibi hareket eder.
  Gösterge onu izler, eşiğe yaklaştıkça %60'tan tam boya büyür, belirginleşir ve 270°'ye kadar döner.
- Evreler: `idle` → `pull` (hareket ediyor, eşiğin altında) → `ready` (eşiği geçti) → `refreshing` → `idle`.
  `pull`'da bırakmak yenilemeden geri yaylanır. `onPhase` her değişimi bildirir.
- `refreshing`'de gösterge döner, içerik eşiğin %80'inde bekler, kök `aria-busy="true"` alır ve `onRefresh()`
  beklenir. `onRefresh` yoksa 600 ms döner. Reddedilen söz yakalanır (hatayı kendin bildir); gösterge yine biter.
  Sonra içerik `settle` ms'de 0'a geri oturur.
- Fareyle yapılan çekmeyi bitiren tıklama yutulur; bir satırın üstünde bırakmak onu açmaz.
- Bileşen kaldırılınca süren animasyonlar iptal edilir.

## Prop'lar

- `onRefresh` — `() => unknown`: eşiğin ötesinde bırakınca ve klavye düğmesinden çalışır. Gösterge sonuçlanana dek
  dönsün diye bir söz (promise) döndür.
- `threshold` — yenilemeyi tetikleyen çekme mesafesi (direnç sonrası), piksel. Varsayılan `72`, en az `24`.
- `disabled` — `true` (ya da bir erişimci) çekmeleri yok sayar ve klavye düğmesini devre dışı bırakır.
- `onPhase` — `(phase) => void`; her evre değişiminde çağrılır.
- `labels` — `{ pull, release, refreshing, refresh }`: duyurulan üç durum ("Pull to refresh", "Release to refresh",
  "Refreshing…") ve klavye düğmesinin metni ("Refresh"). Varsayılanlar çevrilir.
- `indicator` — `true` (varsayılan) dönen ikonlu yuvarlak gösterge; `false` gösterge yok; `(phase) => içerik`
  fonksiyonu yuvarlak göstergenin içine kendi içeriğini çizer ve her evrede yeniden çalışır.
- `icon` — varsayılan göstergenin içinde dönen glif ya da düğüm. Varsayılan: yenile glifi.
- `settle` — geri yaylanmanın süresi, ms. Varsayılan `260`; `false` ya da `0` hemen oturur.
- `refreshButton` — `true` (varsayılan) klavye "Refresh" düğmesini ekler; `false` kaldırır (o zaman yenilemek için
  başka bir yol sun).
- `class` — kaydırma alanına eklenen sınıflar.
- `children` — kayan içerik.

## Olaylar

- `onRefresh()` — yenilemenin kendisi (yukarıya bak).
- `onPhase(phase)` — `"idle"`, `"pull"`, `"ready"` ya da `"refreshing"`; her değişimde bir kez. Titreşim ya da
  analitik için kullan.

## Örnek

```tsx
import { PullToRefresh } from "march/ui";
import { query } from "march/data";

type Post = { id: string; author: string; text: string };

function Feed(props: { api: { feed(o: { signal: AbortSignal }): Promise<Post[]> } }) {
  const posts = query(({ signal }) => props.api.feed({ signal }));
  // the area scrolls itself, so it gets a fixed height from its parent
  return <div style="height: 100dvh">
    <PullToRefresh
      onRefresh={() => posts.refetch()}
      labels={{ pull: "Pull for new posts", refresh: "Load new posts" }}
      onPhase={(phase) => { if (phase === "ready") navigator.vibrate?.(10); }}>
      <For each={posts() ?? []} key="id">{(p) =>
        <article class="post"><strong>{p().author}</strong><p>{p().text}</p></article>}
      </For>
    </PullToRefresh>
  </div>;
}
```

## Erişilebilirlik ve klavye

Çekme hareketinin bir klavye ikizi vardır: alanın üstünde duran, klavye odağı alana kadar görünmeyen ve yenileme
sürerken devre dışı kalan bir "Refresh" düğmesi. Geçerli durum kibar, görsel olarak gizli bir canlı bölgeyle söylenir
("Pull to refresh", "Release to refresh", "Refreshing…") ve alan yenilenirken `aria-busy` olur. Gösterge
`aria-hidden`'dır. Azaltılmış hareket tercihinde gösterge yine döner, çünkü süren bir işi bildirir.

## Sık yapılan hatalar

- PullToRefresh'e yükseklik vermemek: içeriğiyle birlikte büyür ve kendisi hiç kaymaz; kendi kaydırma konumu hep en
  üsttedir ve sayfayı yukarı kaydırmak için yapılan aşağı sürükleme bir çekme başlatır. Sabit yükseklikli bir üst
  öğeye koy.
- Onu, kendisi yerine kayan başka bir kaydırma kabının içine koymak: dıştaki sayfa kayar, bu alan hep en üstte kalır.
  Kayan öğe PullToRefresh olsun.
- Sözü döndürmemek (`onRefresh={() => { posts.refetch(); }}`): gösterge veri gelmeden durur.
- Başka bir yenileme denetimi olmadan `refreshButton`'ı kapatmak: klavye kullananlar artık yenileyemez.
- `threshold`'u parmak mesafesi sanmak: 1:2 direnç yüzünden parmak yaklaşık iki katı yol alır.
