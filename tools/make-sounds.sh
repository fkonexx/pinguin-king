#!/bin/bash
# Збирає звуки гри з набору game-sound-effects (CC0): tools/make-sounds.sh <тека sounds>
set -e; G=$1; O=tools/sfx; mkdir -p $O
c(){ ffmpeg -v error -y -i "$G/$2.mp3" ${3:+-af "$3"} -ac 1 -ar 32000 -b:a 64k $O/$1.mp3; }
for i in 0 1 2 3 4; do c step$i impact-sounds/footstep_snow_00$i; c bump$i impact-sounds/impactSoft_medium_00$i; done
for i in 0 1 2; do c smack$i impact-sounds/impactPunch_heavy_00$i; c glass$i impact-sounds/impactGlass_light_00$i; c wood$i impact-sounds/impactWood_light_00$i; done
c thud impact-sounds/impactMining_000
for i in 1 2 3 4; do c ice$i opengameart/ice-$i; done
c duck freesound/duck-1; c dash opengameart/whoosh-4 "atrim=0:0.6,afade=t=out:st=0.25:d=0.35,highpass=f=500"
c spring1 opengameart/spring-1; c spring2 opengameart/spring-5
c splash1 opengameart/splash-2; c splash2 opengameart/splash-5; c splashbig opengameart/splash-3 "atrim=0.5:2.28,asetpts=PTS-STARTPTS,afade=t=in:d=0.02"
c bub1 opengameart/bubbles-2; c bub2 opengameart/bubbles-5; c gust opengameart/wind-3
c drum1 opengameart/drum-1; c drum2 opengameart/drum-3; c roll opengameart/drumroll-1
c cheer opengameart/crowd-1 "atrim=0:5,afade=t=out:st=3:d=2"
c round music-jingles/jingles_PIZZI10; c pick music-jingles/jingles_PIZZI16; c picked music-jingles/jingles_PIZZI07; c lose music-jingles/jingles_PIZZI12
c win music-jingles/jingles_STEEL01; c king music-jingles/jingles_STEEL02
# безшовна петля вітру: кінець плавно переходить у початок
ffmpeg -v error -y -i $G/opengameart/wind-4.mp3 -filter_complex "[0]atrim=1:9,asetpts=PTS-STARTPTS,afade=t=in:d=2[a];[0]atrim=9:11,asetpts=PTS-STARTPTS,afade=t=out:d=2[b];[a][b]amix=inputs=2:duration=longest:normalize=0" -ac 1 -ar 22050 -b:a 48k $O/windloop.mp3
# нові режими
for i in 1 2 4 5; do c pop$i opengameart/pop-$i; done
for i in 1 2 3; do c eat$i opengameart/squish-$i; done
c slap opengameart/slap-1; c whip opengameart/whip-1; c roar opengameart/roar-2 "atrim=0:2,afade=t=out:st=1.3:d=0.7"; c twig opengameart/twig_snap-1
c clack1 opengameart/clock_tick-1; c clack2 opengameart/clock_tick-3; c ding opengameart/ding-1; c magic opengameart/magic-2 "atrim=0:1.2,afade=t=out:st=0.7:d=0.5"
c goal music-jingles/jingles_PIZZI00; c turn music-jingles/jingles_PIZZI04; c thump impact-sounds/impactSoft_heavy_000; c crash impact-sounds/impactGlass_heavy_000
# частини 2-5
c plop opengameart/bubbles-3; c hiss opengameart/hiss-2; c gull1 opengameart/seagull-1 "atrim=0:1.3,afade=t=out:st=0.9:d=0.4"; c gull2 opengameart/seagull-3 "atrim=0:1.3,afade=t=out:st=0.9:d=0.4"; c lever opengameart/lever-1; c chime opengameart/chime-1 "atrim=0:1.4,afade=t=out:st=0.7:d=0.7"
c wing opengameart/wing_flap-1 "atrim=0:0.7,afade=t=out:st=0.5:d=0.2"; c shutter opengameart/camera-1; c zap opengameart/electric-1 "atrim=0:0.8,afade=t=out:st=0.4:d=0.4"; c chop1 opengameart/chop_food-1 "atrim=0:0.35"; c chop2 opengameart/chop_food-2 "atrim=0:0.35"; c slam1 opengameart/ground_slam-1 "atrim=0:1.4,afade=t=out:st=0.9:d=0.5"; c slam2 opengameart/ground_slam-3 "atrim=0:1.4,afade=t=out:st=0.9:d=0.5"
c dig1 opengameart/dig-1 "atrim=0:0.7,afade=t=out:st=0.45:d=0.25"
c creak1 opengameart/ice-3; c growl freesound/pig-3 "atrim=0:1.2,afade=t=out:st=0.8:d=0.4"
node tools/pack-sounds.js
