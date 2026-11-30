`Skeleton`, içeriğin birazdan belireceği yere gri yer tutucu şekiller çizer: birkaç metin satırı, belli yükseklikte bir
blok (bir görsel, bir grafik) ya da bir daire (bir avatar). Veri yüklenirken üzerlerinden yumuşak bir ışık geçer.
Şekiller kabaca onların yerini alacak içeriğin boyutunda olduğu için veri gelince sayfa düzenini korur: hiçbir şey
zıplamaz ve bekleme, boş bir kutudaki dönen göstergeden daha kısa hissettirir.

## Ne zaman kullanılır

- Yüklenen içeriğin düzenini biliyorsan (profil kartı, satır listesi, makale): **Skeleton**.
- Düzen bilinmiyorsa ya da bütün alan yükleniyorsa: **Loader**.
- Bir düğmede ya da metin satırında küçük bir meşgul işareti: **Spinner** (ya da Button'ın `loading`'i).
- Ölçülebilir miktarı olan iş (bir yükleme): **Progress**.
- Veri yüklendi ve içinde hiçbir şey yok: hiç bitmeyen bir iskelet değil, **Empty**.

## Nasıl çalışır

`Skeleton` bir kez çalışır ve tek bir öğe döndürür. Hangisi olduğu prop'lara bağlıdır ve şu sırayla bakılır:

1. `shape="circle"`: tek bir yuvarlak `<div class="m-skel m-skel-circle">`; varsayılan 2.5rem (`height` 2rem, 2.5rem
   ya da 3.5rem seçer; başka bir boyutu `--m-skel-size` CSS değişkeni belirler). `aria-hidden`'dır.
2. `block`: tek bir dikdörtgen, `<div class="m-skel m-skel-block">`; `sm` / `md` / `lg` için 3rem / 7rem / 14rem
   yüksekliğinde, tam genişlikte. `aria-hidden`'dır.
3. Aksi hâlde: `<div class="m-skel-lines" role="status" aria-busy="true">` içinde `lines` adet ince çubuktan
   (varsayılan 3) oluşan bir sütun; adını `label`'dan alır (varsayılan "Loading"). Son çubuk %60 genişliktedir, böylece
   bir paragrafın sonu gibi görünür.

Yapı oluşturulurken sabitlenir: `lines` ya da `block`'u sonradan değiştirmenin etkisi yoktur; yalnızca `class` ve
`label` bir getter'ı izler. Parıltı bir CSS animasyonudur; `shimmer={false}` ile ve azaltılmış hareket tercihinde
durur. Skeleton'ın durumu ya da zamanlayıcısı yoktur; onu gerçek içerikle değiştir (örneğin bir `<If>`'in öbür
dalında) ve gider.

## Prop'lar

- `lines` — metin çubuğu sayısı. Varsayılan `3`.
- `shortLast` — `true` (varsayılan) birden çok çubuğun sonuncusunu kısaltır; `false` hepsini tam genişlikte tutar.
- `block` — `true` satırlar yerine tek bir dikdörtgen çizer. Varsayılan `false`.
- `height` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`: bloğun yüksekliği ya da dairenin boyutu.
- `shape` — `"circle"` tek bir yuvarlak şekil çizer (avatar yer tutucusu).
- `colors` — `"brand"`: dört kategori rengiyle tonlanmış parıltı; `"single"`: çok renkli temada bile nötr gri parıltı.
  Boş: temanın seçimi.
- `shimmer` — `true` (varsayılan) hareketli ışık; `false` durgun şekiller.
- `label` — satırların erişilebilir adı. Varsayılan "Loading" (çevrilir). Blokların ve dairelerin adı yoktur.
- `class` — öğeye eklenen sınıflar (kendi genişliğin, kenar boşluğun ya da köşe yuvarlaklığın için).

## Örnek

```tsx
import { Skeleton, Avatar } from "march/ui";
import { query } from "march/data";

type User = { name: string; bio: string; avatar: string };

function ProfileCard(props: { api: { me(o: { signal: AbortSignal }): Promise<User> } }) {
  const me = query(({ signal }) => props.api.me({ signal }));
  return <article class="profile">
    {/* the function child receives the loaded user */}
    <If when={me()}>{(u: User) =>
      <div class="profile-row">
        <Avatar src={u.avatar} name={u.name} size="lg" decorative />
        <div><h3>{u.name}</h3><p>{u.bio}</p></div>
      </div>}
      <Else>
        {/* the same layout: a 3.5rem circle where the avatar goes, two lines where the text goes */}
        <div class="profile-row">
          <Skeleton shape="circle" height="lg" />
          <Skeleton lines={2} label="Loading the profile" />
        </div>
      </Else>
    </If>
  </article>;
}
```

## Erişilebilirlik ve klavye

Metin satırları `aria-busy="true"` taşıyan ve "Loading" (ya da senin verdiğin) adlı bir `role="status"` bölgesidir;
ekran okuyucu bu bölümün hâlâ yolda olduğunu bilir. Bloklar ve daireler `aria-hidden`'dır: süs amaçlıdırlar ve bir
bölge için tek durum yeter; onları satırların yanına ya da yüklendiğini söyleyen bir bölgenin içine koy. Hiçbir şey
odaklanamaz. Azaltılmış hareket tercih edenler için parıltı durur.

## Sık yapılan hatalar

- Bir sayfaya çok sayıda satır iskeleti koymak: her biri aynı adlı bir durum bölgesidir. Her bölge için tek bir satır
  iskeleti, gerisi için blok / daire kullan.
- İçeriğe uymayan şekiller (tek satırlık başlık için üç satır): sayfa yine zıplar. Satır sayısını ve blok yüksekliğini
  içeriğe uydur.
- `lines`'ı bir sinyalle değiştirmek: çubuklar bir kez oluşturulur. Yeni bir Skeleton çiz.
- Yükleme başarısız olunca iskeleti yerinde bırakmak: yerine bir **ErrorBox** göster; yoksa kullanıcı sonsuza dek
  bekler.
