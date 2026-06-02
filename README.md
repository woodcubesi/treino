# Treino

Aplicativo local para registrar treinos, acompanhar acumulados e gerar relatório em PDF por período.

## Download do APK

Quando o projeto estiver publicado no GitHub, baixe o APK pela área de releases:

```text
https://github.com/woodcubesi/treino/releases/latest/download/treino.apk
```

Instale o arquivo `treino.apk` no Android. Se o sistema avisar sobre aplicativo de fonte desconhecida, permita a instalação para este arquivo.

## O que o app faz

O Treino registra seus treinos diários, calcula horas acumuladas, calorias queimadas, distância, frequência cardíaca, perda de peso e distribuição por modalidade. Também gera relatório em PDF e permite exportar/importar backup em JSON.

## Como usar

Abra `index.html` no navegador. Os dados ficam salvos no `localStorage` do próprio navegador.

## Android com Capacitor

Este projeto também pode ser empacotado como aplicativo Android usando Capacitor.

Pré-requisitos para gerar APK:

- JDK 21 ou superior. O JDK embutido no Android Studio funciona bem para este projeto.
- Android Studio ou Android SDK instalado.
- Android SDK Platform 36 instalado.
- Variável `ANDROID_HOME` ou `ANDROID_SDK_ROOT` apontando para o SDK Android.

Com os pré-requisitos e dependências instalados, use:

```bash
npm run build
npm run cap:sync
```

Para abrir no Android Studio:

```bash
npm run cap:open
```

Para gerar um APK debug pelo Gradle:

```bash
npm run android:debug
```

O APK debug fica em `android/app/build/outputs/apk/debug/app-debug.apk`.

Se o build falhar com mensagem de Java 8 ou `invalid source release: 21`, configure o Gradle/Android Studio para usar JDK 21.

## Recursos da primeira versão

- Cadastro diário de treino com tipo, data, hora, tempo, calorias, frequência cardíaca, distância opcional, peso e gordura corporal.
- Perfil com idade para calcular a frequência cardíaca máxima pela fórmula `220 - idade`.
- Acumulado geral de treinos, horas, calorias, distância, frequência cardíaca média e perda de peso.
- Percentual de tempo e calorias por tipo de treino.
- Filtro por intervalo de datas.
- Relatório em PDF do período filtrado ou de todos os registros.
- Exportação e importação de backup em JSON.

## Tipos de treino

Academia: Esteira, Bike, Elíptico, Escada, Musculação, Crossfit, Pilates e Natação.

Ao ar livre: Corrida e Caminhada.
