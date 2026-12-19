function mottaKommando (melding: string) {
    // Format: koffertID|pakkeID|kommando|verdi (maks. 19 ASCII-tegn).
    deler = melding.split("|")
    if (deler.length != 4) {
        return
    }
    // Bare felles start godtar mottaker 0. Andre kommandoer er adressert.
    tilAlle = deler[0] == "0" && deler[2] == "SALL"
    if (!(tilAlle) && deler[0] != "" + koffertID) {
        return
    }
    // En koffert som har startet skal ignorere nye felles startmeldinger.
    if (tilAlle && harGyldigTid) {
        return
    }
    id = parseInt(deler[1])
    kommando = deler[2]
    verdi = parseInt(deler[3])
    if (!(id >= 1 && id <= 999999) || !(verdi >= 0 && verdi <= 86400)) {
        return
    }
    if (kommando == "Q") {
        // Svar på samme gruppe. Gjentatte spørsmål må få nye svar,
        // også hvis det første svaret gikk tapt. Ikke endre sistePakkeID.
        sekunder = -1
        if (harGyldigTid && nedtelling) {
            sekunder = Math.max(0, Math.idiv(sluttTid - input.runningTime() + 999, 1000))
        }
        radio.sendString("" + koffertID + "|" + id + "|T|" + sekunder)
        return
    }
    if (id == sistePakkeID) {
        return
    }
    if (!(kommando == "S" || kommando == "SALL" || kommando == "O1" || kommando == "O2" || kommando == "L" || kommando == "N" || kommando == "G1" || kommando == "G2" || kommando == "G3" || kommando == "R")) {
        return
    }
    if (kommando == "N" && (verdi < 1 || verdi > 3)) {
        return
    }
    sistePakkeID = id
    if (kommando == "S" || kommando == "SALL") {
        settNiva(1, verdi)
    } else if (kommando == "O1") {
        pins.servoWritePin(telefonServoPinne, servoApen)
    } else if (kommando == "O2") {
        pins.servoWritePin(rfidServoPinne, servoApen)
    } else if (kommando == "L") {
        pins.servoWritePin(telefonServoPinne, servoLukket)
        pins.servoWritePin(rfidServoPinne, servoLukket)
    } else if (kommando == "N") {
        settNiva(verdi, -1)
    } else if (kommando == "G1") {
        settNiva(1, verdi)
    } else if (kommando == "G2") {
        settNiva(2, verdi)
    } else if (kommando == "G3") {
        settNiva(3, verdi)
    } else if (kommando == "R") {
        control.reset()
    }
}
function toSifre (tall: number) {
    if (tall < 10) {
        return "0" + tall
    }
    return "" + tall
}
function losTelefonoppgave () {
    telefonOppgaveLost = true
    telefonSignalAktivt = true
    pins.servoWritePin(telefonServoPinne, servoApen)
    seierssignaler.push(true)
}
function stoppNedtelling (tekst: string, feilet: boolean) {
    minVersjon = rundeVersjon
    avslutterRunde = true
    nedtelling = false
    telefonSignalAktivt = false
    seierssignalAktivt = false
    seierssignaler = []
    tekstTilVisning = tekst
    music.stopAllSounds()
    if (feilet) {
        neoPixelRing.showColor(neopixel.colors(NeoPixelColors.Red))
        music.play(music.tonePlayable(349, music.beat(BeatFraction.Half)), music.PlaybackMode.UntilDone)
        if (minVersjon != rundeVersjon) {
            return
        }
        music.play(music.tonePlayable(330, music.beat(BeatFraction.Half)), music.PlaybackMode.UntilDone)
        if (minVersjon != rundeVersjon) {
            return
        }
        music.play(music.tonePlayable(311, music.beat(BeatFraction.Half)), music.PlaybackMode.UntilDone)
        if (minVersjon != rundeVersjon) {
            return
        }
        music.play(music.tonePlayable(294, music.beat(BeatFraction.Double)), music.PlaybackMode.UntilDone)
        if (minVersjon != rundeVersjon) {
            return
        }
        if (steg == -1) {
            for (let index = 0; index < 4; index++) {
                neoPixelKlipping.showColor(neopixel.colors(NeoPixelColors.Red))
                basic.pause(500)
                if (minVersjon != rundeVersjon) {
                    return
                }
                neoPixelKlipping.clear()
                neoPixelKlipping.show()
                basic.pause(500)
                if (minVersjon != rundeVersjon) {
                    return
                }
            }
            neoPixelKlipping.showColor(neopixel.colors(NeoPixelColors.Red))
        }
    } else {
        neoPixelRing.showColor(neopixel.colors(NeoPixelColors.Green))
        music.play(music.builtInPlayableMelody(Melodies.PowerUp), music.PlaybackMode.UntilDone)
        if (minVersjon != rundeVersjon) {
            return
        }
    }
    avslutterRunde = false
}
input.onButtonPressed(Button.A, function () {
    startNedtelling()
})
function erKlokketekst (tekst: string) {
    return tekst.length == 5 && tekst.charAt(2) == ":"
}
function feiletKlipping () {
    steg = -1
    stoppNedtelling("DATA SENDT", true)
}
function tegnNedtellingsring () {
    for (let indeks = 0; indeks <= antallNeoPixels - 1; indeks++) {
        styrke = Math.idiv(indeks * 256, antallNeoPixels)
        neoPixelRing.setPixelColor(antallNeoPixels - 1 - indeks, neopixel.rgb(styrke, styrke, 0))
    }
    neoPixelRing.show()
}
// Niva 1: telefon. Niva 2: RFID. Niva 3: klipping.
// nyTidSekunder = -1 beholder den opprinnelige sluttiden.
// En positiv verdi gjenoppretter/starter fra mottatt tid.
function settNiva (niva: number, nyTidSekunder: number) {
    if (niva < 1 || niva > 3) {
        return
    }
    if (nyTidSekunder < 0 && !(harGyldigTid)) {
        serial.writeLine("Ingen sluttid: hent tid fra en aktiv koffert med kontrollen først")
        return
    }
    beholdtSluttTid = sluttTid
    if (nyTidSekunder >= 0) {
        beholdtSluttTid = input.runningTime() + nyTidSekunder * 1000
    }
    // Ingen tidligere lyd-/blinksekvens skal overskrive det nye nivaet.
    rundeVersjon += 1
    nedtelling = false
    avslutterRunde = false
    telefonSignalAktivt = false
    seierssignalAktivt = false
    seierssignaler = []
    music.stopAllSounds()
    steg = 0
    flyttetKoffert = false
    nummer = ""
    pulser = 0
    telefonnummer = ""
    telefonOppgaveLost = niva >= 2
    rfidOppgaveLost = niva >= 3
    forrigeNiva = pins.digitalReadPin(telefonPuls)
    forrigeKnappNiva = pins.digitalReadPin(telefonReset)
    startvinkel = input.rotation(Rotation.Pitch)
    startrull = input.rotation(Rotation.Roll)
    sluttTid = beholdtSluttTid
    harGyldigTid = true
    sistVistSekund = -1
    neoPixelKlipping.clear()
    neoPixelKlipping.show()
    radio.setGroup(gruppeBasis + koffertID)
    if (sluttTid <= input.runningTime()) {
        stoppNedtelling("DATA SENDT", true)
        return
    }
    if (niva >= 2) {
        pins.servoWritePin(telefonServoPinne, servoApen)
    } else {
        pins.servoWritePin(telefonServoPinne, servoLukket)
    }
    if (niva >= 3) {
        pins.servoWritePin(rfidServoPinne, servoApen)
        neoPixelKlipping.showColor(neopixel.colors(NeoPixelColors.Blue))
    } else {
        pins.servoWritePin(rfidServoPinne, servoLukket)
    }
    tegnNedtellingsring()
    nedtelling = true
}
input.onButtonPressed(Button.B, function () {
    pins.servoWritePin(telefonServoPinne, servoLukket)
    pins.servoWritePin(rfidServoPinne, servoLukket)
})
radio.onReceivedString(function (melding) {
    mottaKommando(melding)
})
function startNedtelling () {
    if (nedtelling || avslutterRunde) {
        return
    }
    settNiva(1, varighetSekunder)
}
function spillSeierssignal (telefon: boolean) {
    minVersjon2 = rundeVersjon
    seierssignalAktivt = true
    music.stopAllSounds()
    seiertoner = [
    523,
    659,
    784,
    1047
    ]
    for (let tone of seiertoner) {
        if (!(seierssignalAktivt) || minVersjon2 != rundeVersjon) {
            return
        }
        neoPixelRing.showColor(neopixel.colors(NeoPixelColors.Green))
        music.play(music.tonePlayable(tone, 250), music.PlaybackMode.InBackground)
        basic.pause(250)
        if (!(seierssignalAktivt) || minVersjon2 != rundeVersjon) {
            return
        }
        neoPixelRing.clear()
        neoPixelRing.show()
        basic.pause(250)
    }
    if (seierssignalAktivt && minVersjon2 == rundeVersjon) {
        tegnNedtellingsring()
        seierssignalAktivt = false
        if (telefon) {
            nummer = ""
            pulser = 0
            telefonSignalAktivt = false
        }
    }
}
let siffer = 0
let sistePulsTid = 0
let na = 0
let knappNiva = 0
let niva = 0
let klipp3Niva = 0
let klipp2Niva = 0
let klipp1Niva = 0
let topplinje = ""
let tomSkjerm = false
let sistTegnetNummer = ""
let telefonnummerForkortet = false
let sistTegnetTekst = ""
let hovedtekstEndret = false
let hovedtekst = ""
let sekunder2 = 0
let minutter = 0
let sekunderIgjen = 0
let tidIgjenMs = 0
let minVersjon4 = 0
let endringRoll = 0
let endringPitch = 0
let minVersjon3 = 0
let seiertoner: number[] = []
let minVersjon2 = 0
let startrull = 0
let startvinkel = 0
let forrigeKnappNiva = 0
let forrigeNiva = 0
let rfidOppgaveLost = false
let telefonnummer = ""
let pulser = 0
let nummer = ""
let flyttetKoffert = false
let beholdtSluttTid = 0
let styrke = 0
let steg = 0
let seierssignalAktivt = false
let avslutterRunde = false
let rundeVersjon = 0
let minVersjon = 0
let seierssignaler: boolean[] = []
let telefonSignalAktivt = false
let telefonOppgaveLost = false
let sluttTid = 0
let nedtelling = false
let sekunder = 0
let verdi = 0
let kommando = ""
let id = 0
let harGyldigTid = false
let tilAlle = false
let deler: string[] = []
let neoPixelKlipping: neopixel.Strip = null
let neoPixelRing: neopixel.Strip = null
let tekstTilVisning = ""
let sistVistSekund = 0
let antallNeoPixels = 0
let varighetTimer = 0
let varighetSekunder = 0
let telefonReset = 0
let telefonPuls = 0
let telefonServoPinne = 0
let rfidServoPinne = 0
let servoLukket = 0
let servoApen = 0
let sistePakkeID = 0
let gruppeBasis = 0
let koffertID = 0
// KOFFERT MED RADIOKONTROLL – full kode, basert pa siste vedlagte program.
// VIKTIG: Sett koffertID forskjellig (1..8) for hver koffert for nedlasting.
// OLED/RFID/NeoPixel: bruk samme utvidelser som i ditt fungerende prosjekt.
// A: lokal ny runde (bruk kontrollen for lagring av sluttid).
// B: lukk begge luker. Hent tid svarer uten å endre spillet.
// Gruppe 23 bare for forste start; 100+koffertID etter start.
koffertID = 1
let fellesGruppe = 23
gruppeBasis = 100
sistePakkeID = -1
let godkjentRFID = "ANNA"
// Bytt til nummeret elevene skal finne. Behold anførselstegnene.
let riktigTelefonnummer = "2525232724910"
servoApen = 48
servoLukket = 80
// Bytt disse pinnevalgene hvis den fysiske koblingen endres.
rfidServoPinne = AnalogPin.P1
telefonServoPinne = AnalogPin.P2
telefonPuls = DigitalPin.P3
telefonReset = DigitalPin.P6
let klipp1Pinne = DigitalPin.P4
let klipp2Pinne = DigitalPin.P8
let klipp3Pinne = DigitalPin.P10
let varighetMinutter = 90
varighetSekunder = varighetTimer * 3600 + varighetMinutter * 60
antallNeoPixels = 16
sistVistSekund = -1
tekstTilVisning = "KLAR"
led.enable(false)
pins.setPull(telefonPuls, PinPullMode.PullDown)
pins.setPull(telefonReset, PinPullMode.PullDown)
pins.setPull(klipp1Pinne, PinPullMode.PullDown)
pins.setPull(klipp2Pinne, PinPullMode.PullDown)
pins.setPull(klipp3Pinne, PinPullMode.PullDown)
neoPixelRing = neopixel.create(DigitalPin.P12, antallNeoPixels, NeoPixelMode.RGB)
neoPixelKlipping = neopixel.create(DigitalPin.P9, 3, NeoPixelMode.RGBW)
neoPixelRing.setBrightness(20)
neoPixelRing.clear()
neoPixelRing.show()
neoPixelKlipping.setBrightness(100)
neoPixelKlipping.clear()
neoPixelKlipping.show()
pins.servoWritePin(rfidServoPinne, servoLukket)
pins.servoWritePin(telefonServoPinne, servoLukket)
radio.setGroup(fellesGruppe)
radio.setTransmitPower(7)
kitronik_VIEW128x64.controlDisplayOnOff(kitronik_VIEW128x64.onOff(true))
RFID_RC522.Init()
basic.forever(function () {
    if (nedtelling && telefonOppgaveLost && !(rfidOppgaveLost)) {
        minVersjon3 = rundeVersjon
        let rfidData = RFID_RC522.read().trim()
if (minVersjon3 == rundeVersjon && nedtelling && telefonOppgaveLost && !(rfidOppgaveLost) && rfidData == godkjentRFID) {
            rfidOppgaveLost = true
            neoPixelKlipping.showColor(neopixel.colors(NeoPixelColors.Blue))
            pins.servoWritePin(rfidServoPinne, servoApen)
            seierssignaler.push(false)
        }
    }
    basic.pause(100)
})
basic.forever(function () {
    if (nedtelling && !(flyttetKoffert) && !(seierssignalAktivt)) {
        endringPitch = Math.abs(input.rotation(Rotation.Pitch) - startvinkel)
        endringRoll = Math.abs(input.rotation(Rotation.Roll) - startrull)
        endringRoll = Math.min(endringRoll, 360 - endringRoll)
        if (endringPitch > 10 || endringRoll > 10) {
            flyttetKoffert = true
            minVersjon4 = rundeVersjon
            music.setVolume(255)
            music.play(music.tonePlayable(262, music.beat(BeatFraction.Whole)), music.PlaybackMode.UntilDone)
            if (minVersjon4 == rundeVersjon && nedtelling && !(seierssignalAktivt)) {
                music.play(music.createSoundExpression(WaveShape.Noise, 500, 3106, 255, 255, 2000, SoundExpressionEffect.None, InterpolationCurve.Linear), music.PlaybackMode.UntilDone)
            }
        }
    }
    basic.pause(50)
})
basic.forever(function () {
    if (nedtelling) {
        tidIgjenMs = sluttTid - input.runningTime()
        if (tidIgjenMs <= 0) {
            stoppNedtelling("DATA SENDT", true)
        } else {
            sekunderIgjen = Math.idiv(tidIgjenMs + 999, 1000)
            if (sekunderIgjen != sistVistSekund) {
                sistVistSekund = sekunderIgjen
                minutter = Math.idiv(sekunderIgjen, 60)
                sekunder2 = sekunderIgjen % 60
                tekstTilVisning = "" + toSifre(minutter) + ":" + toSifre(sekunder2)
            }
        }
    }
    basic.pause(10)
})
// All tegning på OLED skjer i denne løkka.
basic.forever(function () {
    hovedtekst = tekstTilVisning
    if (!(telefonOppgaveLost)) {
        telefonnummer = nummer
    } else if (telefonSignalAktivt) {
        telefonnummer = riktigTelefonnummer
    } else {
        telefonnummer = ""
    }
    hovedtekstEndret = hovedtekst != sistTegnetTekst
    telefonnummerForkortet = telefonnummer.length < sistTegnetNummer.length
    tomSkjerm = telefonnummerForkortet || hovedtekstEndret && !(erKlokketekst(hovedtekst) && erKlokketekst(sistTegnetTekst))
    if (tomSkjerm) {
        kitronik_VIEW128x64.clear()
    }
    if (hovedtekstEndret || tomSkjerm) {
        if (erKlokketekst(hovedtekst)) {
            kitronik_VIEW128x64.setFontSize(kitronik_VIEW128x64.FontSelection.Giant)
            kitronik_VIEW128x64.show(hovedtekst, 1, kitronik_VIEW128x64.ShowAlign.Centre)
        } else {
            kitronik_VIEW128x64.setFontSize(kitronik_VIEW128x64.FontSelection.Big)
            kitronik_VIEW128x64.show(hovedtekst, 2, kitronik_VIEW128x64.ShowAlign.Centre)
        }
        sistTegnetTekst = hovedtekst
    }
    if (telefonnummer.length > 0 && (tomSkjerm || telefonnummer != sistTegnetNummer)) {
        topplinje = ("Nummer: " + telefonnummer).substr(0, 25)
        kitronik_VIEW128x64.setFontSize(kitronik_VIEW128x64.FontSelection.Normal)
        kitronik_VIEW128x64.show(topplinje, 1, kitronik_VIEW128x64.ShowAlign.Left)
    }
    sistTegnetNummer = telefonnummer
    basic.pause(10)
})
basic.forever(function () {
    if (nedtelling && rfidOppgaveLost) {
        klipp1Niva = pins.digitalReadPin(klipp1Pinne)
        klipp2Niva = pins.digitalReadPin(klipp2Pinne)
        klipp3Niva = pins.digitalReadPin(klipp3Pinne)
        if (steg == 0) {
            if (klipp3Niva == 0 || klipp2Niva == 0) {
                feiletKlipping()
            } else if (klipp1Niva == 0) {
                steg = 1
                neoPixelKlipping.setPixelColor(2, neopixel.colors(NeoPixelColors.Green))
                neoPixelKlipping.show()
                music.play(music.stringPlayable("C E G C5 - - - - ", 600), music.PlaybackMode.InBackground)
            }
        } else if (steg == 1) {
            if (klipp3Niva == 0) {
                feiletKlipping()
            } else if (klipp2Niva == 0) {
                steg = 2
                neoPixelKlipping.setPixelColor(1, neopixel.colors(NeoPixelColors.Green))
                neoPixelKlipping.show()
                music.play(music.stringPlayable("C E G C5 - - - - ", 600), music.PlaybackMode.InBackground)
            }
        } else if (steg == 2 && klipp3Niva == 0) {
            steg = 3
            neoPixelKlipping.setPixelColor(0, neopixel.colors(NeoPixelColors.Green))
            neoPixelKlipping.show()
            stoppNedtelling("STOPPET", false)
        }
    }
    basic.pause(50)
})
// Telefonskive på P3. Knappen på P6 sletter siste siffer.
control.inBackground(function () {
    forrigeNiva = pins.digitalReadPin(telefonPuls)
    forrigeKnappNiva = pins.digitalReadPin(telefonReset)
    serial.writeValue("P6 ved oppstart", forrigeKnappNiva)
    while (true) {
        niva = pins.digitalReadPin(telefonPuls)
        knappNiva = pins.digitalReadPin(telefonReset)
        na = input.runningTime()
        // Slett siste siffer én gang ved knappetrykk.
        if (forrigeKnappNiva == 0 && knappNiva == 1) {
            if (nummer.length > 0) {
                nummer = nummer.substr(0, nummer.length - 1)
            }
            pulser = 0
            serial.writeLine("Nummer etter sletting: " + nummer)
        } else if (nedtelling && !(telefonOppgaveLost)) {
            // Ignorer nye stigende flanker innen 15 ms etter en puls.
            if (forrigeNiva == 0 && niva == 1 && (pulser == 0 || na - sistePulsTid >= 15)) {
                pulser += 1
                sistePulsTid = na
            }
            if (pulser > 0 && na - sistePulsTid >= 500) {
                if (pulser <= 10) {
                    siffer = pulser % 10
                    nummer = "" + nummer + siffer
                    serial.writeLine("Nummer: " + nummer)
                    if (nedtelling && !(telefonOppgaveLost) && nummer == riktigTelefonnummer) {
                        losTelefonoppgave()
                    }
                } else {
                    serial.writeValue("Avvist pulstall", pulser)
                }
                pulser = 0
            }
        }
        forrigeNiva = niva
        forrigeKnappNiva = knappNiva
        basic.pause(2)
    }
})
control.inBackground(function () {
    while (true) {
        if (nedtelling) {
            if (seierssignaler.length > 0) {
                spillSeierssignal(seierssignaler.shift())
            } else {
                neoPixelRing.rotate(-1)
                neoPixelRing.show()
            }
        }
        basic.pause(1000 / antallNeoPixels)
    }
})
