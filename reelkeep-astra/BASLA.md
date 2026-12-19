# Reelkeep Astra sürümü: bilgisayarında çalıştırma

## 1. Bir kere kurulacaklar
- **Node.js** (LTS sürümü): https://nodejs.org adresinden indirip kur.
- **Git**: https://git-scm.com adresinden indirip kur.
- **Codex CLI**: zaten kurulu. Değilse: `npm install -g @openai/codex`

## 2. Projeyi indir
Bir klasör aç (örneğin `Belgeler\Oyunlar`), o klasörde terminali aç
(adres çubuğuna `cmd` yazıp Enter) ve sırayla yaz:

```
git clone -b claude/inspiring-mccarthy-iyhugf https://github.com/bartuinsta1/new.git reelkeep-proje
cd reelkeep-proje\reelkeep-astra
npm install
```

## 3. Oyunu aç
```
npm run dev
```
Terminalde çıkan adresi (genelde http://localhost:5173) tarayıcıda aç.
Kapatmak için terminalde Ctrl+C.

## 4. Astra ile çalış
Yeni bir terminal aç, aynı klasöre gel (`cd reelkeep-proje\reelkeep-astra`) ve yaz:

```
codex --model gpt-6.3-astra
```
(Model adı farklı görünürse Codex içinde `/model` yazıp listeden GPT-6.3 Astra'yı seç.)

Codex bu klasördeki `AGENTS.md` dosyasını kendisi okur; oyunu ve kuralları oradan öğrenir.
İlk mesaj olarak şunu yapıştırabilirsin:

> AGENTS.md'yi oku. Önce oyunu çalıştırıp mevcut grafiklere bak ve bana fotojenik hale getirmek
> için 5-6 maddelik bir plan çıkar. Ben onaylayınca adım adım uygula; her adımdan sonra
> typecheck çalıştır ve neyi değiştirdiğini söyle. Oynanışa ve arayüz yerleşimine dokunma.

## 5. Kaydetmek
Beğendiğin bir noktada (proje klasöründe):
```
git add reelkeep-astra
git commit -m "Astra grafik geçişi"
git push
```
Asıl oyun `reelkeep\` klasöründe olduğu gibi kalır; Astra yalnızca `reelkeep-astra\` içinde çalışır.
