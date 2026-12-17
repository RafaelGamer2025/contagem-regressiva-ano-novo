# Contagem regressiva para o Ano Novo

Aplicação Flask com relógio de Brasília, fogos e ramificações de reset temporal.

## Executar localmente

Requer Python 3.10 ou superior.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Abra `http://127.0.0.1:5000`.

## Sequência

Aos dois minutos da virada, aparece **PREPARA O CORAÇÃO — ANO NOVOOOO!**. Com um minuto restante:

- Se **Acelerar** foi usado, ocorre um sorteio obrigatório: 50% de *Bite the Dust* e 50% de reset universal.
- Caso contrário, há 50% de chance de *Bite the Dust*. Se não ocorrer, *Crucified* para na virada e a tela se parte; o Time Skip volta aos últimos 10 segundos antes de 00:00.

*Bite the Dust* exibe o GIF em tela cheia com a explosão, sem texto. O reset não mostra texto; depois, o contador retorna a uma hora antes da virada. Ao pressionar o botão de pulo, o áudio Time Skip começa durante a contagem de 10 segundos até 00:00. Na virada, há 10% de chance de abrir a fenda dimensional; após atravessá-la, o contador pisca de 00:00:00 a 00:00:10, novas rachaduras se abrem a cada segundo e toca o áudio King Crimson. Nos outros 90% dos casos, há uma celebração de Ano Novo com fogos.

## Mídia

- GIF Bite the Dust: Tenor, publicação de M1v1. [Página original](https://tenor.com/pt-BR/view/bite-the-dust-kira-yoshikage-kira-m1v1-jjba-gif-18394826083527142889). Arquivo local em `static/media/bite-the-dust.gif`.
- Som King Crimson Deactivation: MyInstants. [Página original](https://www.myinstants.com/pt/instant/king-crimson-deactivation-14898/). [MP3 original](https://www.myinstants.com/media/sounds/uncrimson.mp3). Cópia local em `static/audio/king-crimson-deactivation.mp3`.
- Os outros sons recebidos estão em `static/audio/`.
