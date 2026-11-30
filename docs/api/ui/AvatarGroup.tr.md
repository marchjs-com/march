`AvatarGroup`, bir şeye ait kişileri üst üste binen avatarlardan oluşan kısa bir sıra olarak gösterir: bir etkinliğin
katılımcıları, bir projenin üyeleri, bir mesajı okuyanlar. Ona bir ad listesi (ya da `{ name, src, color }` nesneleri)
verirsin; ilk birkaçını Avatar olarak çizer, kalanları tek bir "+N" balonunda toplar. Böylece 3 kişilik de 300 kişilik
de bir liste aynı küçük yeri kaplar.

## Ne zaman kullanılır

- Bir başlığın, kartın ya da mesajın yanında kısa, görsel bir "kimler var": **AvatarGroup**.
- Tek bir kişi: tek bir **Avatar**.
- Adları, rolleri ve eylemleriyle kişilerin tam listesi: gerçek bir liste (Avatar ve ad içeren `<For>` satırları) ya da
  **Table**; grup ayrıntı değil yüz gösterir.
- Her kişinin açılabildiği hikâye şeridi: yan yana **StoryRing** düğmeleri.

## Nasıl çalışır

`AvatarGroup` bir kez çalışır ve bir `<span class="m-avatars" role="group">` döndürür. İçi tek bir reaktif bloktur:
`names`, `max`, `size`, `color` ya da `shape` değişince avatarlar yeni değerlerle yeniden çizilir (liste kısa olduğu
için bu ucuzdur).

- İlk `max` girdi (varsayılan 4) Avatar olur; metin bir addır, nesne ise `name`, isteğe bağlı `src` (fotoğraf) ve
  isteğe bağlı `color` verir.
- Kalan kişi varsa en sona `"+N"` metinli bir Avatar eklenir (sınıfı `m-avatar-more`, nötr gri). `more={false}` ile
  balon çizilmez; `more={(rest) => …}` fonksiyonuyla balonun içine kendi içeriğin girer.
- Avatarlar yarım rem üst üste biner, aralarında yüzey renginde 2 px'lik bir halka olur. `spacing="gap"` onları küçük
  bir boşlukla yan yana dizer. Bindirme mantıksal kenar boşluklarıyla yapılır; sağdan sola sayfalarda aynalanır.
- `size`, `shape` ve `color` her Avatar'a geçer; kişinin kendi `color`'ı grubunkinden önce gelir.

## Prop'lar

- `names` (zorunlu) — kişiler: her girdi `string` ya da `{ name: string; src?: string; color?: ColorToken }`. Düz bir
  dizi ya da erişimci / sinyal.
- `max` — balondan önce gösterilen avatar sayısı. Varsayılan `4`.
- `size` — her avatarın boyutu: `"xs"`, `"sm"` (varsayılan), `"md"`, `"lg"`, `"xl"`. Varsayılanın `sm` olduğuna,
  yani tek Avatar'dan bir adım küçük olduğuna dikkat et.
- `label` — grubun erişilebilir adı. Metin ya da erişimci, veya sayıyı alan bir fonksiyon `(count) => string`.
  Varsayılan "N kişi" (çevrilmiş). Tek parametreli fonksiyon sayı biçimi, parametresiz fonksiyon erişimci sayılır.
- `more` — "+N" balonu: `true` (varsayılan), `false` (yok) ya da kendi içeriğin için `(rest) => içerik`.
- `spacing` — `"overlap"` (varsayılan) ya da `"gap"`.
- `color` — her adın kendi rengi yerine tüm avatarlar için tek bir tema renk adı.
- `shape` — tüm avatarlar için `"circle"` (varsayılan) ya da `"square"`.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { AvatarGroup } from "march/ui";

interface Member { id: string; name: string; photo?: string }

function ProjectHeader(props: { title: string; members: Member[] }) {
  // the group takes names or { name, src } objects
  const people = () => props.members.map((m) => ({ name: m.name, src: m.photo }));
  return <header class="project-head">
    <h2>{props.title}</h2>
    <AvatarGroup names={people} max={5} size="md"
      label={(n) => `${n} members`}
      more={(rest) => <b>{rest}+</b>} />
  </header>;
}
```

## Erişilebilirlik ve klavye

Kök, etiketle ("5 kişi") adlandırılmış bir `role="group"`'tur; bu sayı balonda gizlenenler dahil herkesi sayar. Her
avatar kişisinin adıyla adlandırılmış bir resimdir; varsayılan balonun adı "+N"dir. Hiçbir şey odak almaz. Grup tam
listeyi açacaksa onu bir Button'ın içine koy ve düğmeye ad ver (örneğin "12 üyenin hepsini göster").

## Sık yapılan hatalar

- Diziyi yerinde değiştirmek (`members.push(x)`): sinyal bunu görmez. Yeni bir dizi ata
  (`$members = [...$members, x]`).
- `label={() => "Ekip"}` yazıp sayı biçimini, ya da `label={(n) => …}` yazıp erişimciyi beklemek: hangisi olduğuna
  parametre sayısı karar verir.
- `max`'ın etiketteki sayıyı da sınırlamasını beklemek: etiket her zaman tüm kişileri sayar.
- Gruba `size="md"`, kişi nesnesine `size="sm"` vermek: kişilerin kendi boyutu yoktur; boyutu grupta ayarla.
