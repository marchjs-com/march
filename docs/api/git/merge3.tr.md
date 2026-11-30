`merge3`, üç yönlü bir metin birleştirmesidir. Ortak atayı (`base`) ve ondan çıkıp ayrı ayrı düzenlenmiş iki sürümü
(`ours` ve `theirs`) verirsin; iki tarafın değişikliklerini birleştirir. Bir bölgeye yalnızca bir taraf dokunduysa o taraf
kazanır. İki taraf aynı satırları farklı değiştirdiyse metne git'in çakışma işaretlerini bırakır ve sayısını döndürür;
kullanıcı elle çözer. Bir birleştirme (merge), rebase, cherry-pick ya da stash uygulaması her metin dosyasında bunu çalıştırır.

## Ne zaman kullanılır

- Bir metnin iki düzenlemesini birleştirmek (iki sekmede düzenlenen belge, iki cihazda değişen eşitlenmiş dosya): **merge3**.
- Bir deponun dallarını birleştirmek: `repo.merge(ref)` çağır; temel commit'i bulur ve dosya başına `merge3` çalıştırır.
- Tek bir karşılaştırmadan blok seçmek: **applyHunks**.

## Nasıl çalışır

Önce kısayollar: iki taraf eşitse ya da biri `base`'e eşitse cevap diğer taraftır, çakışma olmaz. Aksi halde fonksiyon
`ours` ve `theirs` satırlarını `diffLines` ile `base`'e hizalar, `base` üzerinde yürür ve herhangi bir tarafın farklı
olduğu bölgeleri işler. Yalnızca bir tarafta ya da iki tarafta aynı biçimde değişen bölge temiz birleşir. İki tarafta
farklı değişen bölge çakışma bloğu olur:

```text
<<<<<<< ours
(our lines)
=======
(their lines)
>>>>>>> theirs
```

Çakışan tarafta son satır sonu eksikse eklenir; böylece işaretler kendi satırında kalır. `|||||||` taban bölümü yoktur.
Fonksiyon eşzamanlı, saf ve satır tabanlıdır; kodun yapısını anlamaz.

## Parametreler

- `base: string`: ortak ata metin.
- `ours: string`: elinde tuttuğun sürüm (geçerli dal).
- `theirs: string`: içeri aldığın sürüm.
- `labels = { ours: "ours", theirs: "theirs" }`: işaretlerin yanına yazılan adlar, örneğin dal adı.

## Dönüş değeri

`{ text: string, conflicts: number }`: birleşmiş metin ve içindeki çakışma bloğu sayısı. `conflicts === 0` temiz
birleşme demektir.

## Örnek

```ts
import { merge3 } from "march/git";

const base = "title\nbody\nfooter\n";
const mine = "My title\nbody\nfooter\n";
const other = "title\nbody\nfooter v2\n";

const clean = merge3(base, mine, other);
// { text: "My title\nbody\nfooter v2\n", conflicts: 0 }: they touched different lines

const clash = merge3(base, "A\nbody\nfooter\n", "B\nbody\nfooter\n", { ours: "main", theirs: "feature" });
console.log(clash.conflicts);   // 1: the first line holds <<<<<<< main … >>>>>>> feature
```

## Sık yapılan hatalar

- Yanlış `base` vermek (iki düzenlemenin ortak atası yerine eski olanı gibi): sahte çakışmalar ya da sessizce kaybolan
  değişiklikler çıkar.
- Sonucu `conflicts`'a bakmadan kaydetmek. Sıfırdan büyük bir sayı, metinde hâlâ işaretler olduğu anlamına gelir.
- İkili veriye ya da küçültülmüş (minified) dosyaya uygulamak: tek bir değişen satır, bütün dosya demektir.
