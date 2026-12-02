from pathlib import Path
from html import escape
import json

root = Path(__file__).resolve().parent
site = root / 'public'
data = json.loads((root / 'prompts.json').read_text(encoding='utf8'))
steps = [(s['title'], s['instruction'], s['prompt']) for s in data['steps']]
scenes = [(s['number'], s['time'], s['title'], s['prompt']) for s in data['scenes']]
beats = [s['instruction'] for s in data['scenes']]
common = data['common']
def card(i,title,note,body,prefix):
    pid=f'{prefix}-{i}'
    return f'''<details id="{pid}" {'open' if i==1 and prefix=='step' else ''}><summary><span class="number">{i:02}</span><strong>{escape(title)}</strong><span class="plus" aria-hidden="true"></span></summary><div class="content"><p>{escape(note)}</p><pre id="text-{pid}">{escape(body)}</pre><button class="copy" data-copy="text-{pid}">프롬프트 복사</button></div></details>'''
cards=''.join(card(i,*row,'step') for i,row in enumerate(steps,1))
scene_cards=''.join(card(i,title,beats[i-1],common+'\n\n'+body,'shot') for i,(_,tm,title,body) in enumerate(scenes,1))
alltext=['JUPT · 모두를 위한 AI','〈이혼했다며?〉 Grok 프롬프트','같은 채팅에서 순서대로 복사해 사용하세요.']
alltext += [f'{i}. {t}\n{p}' for i,(t,_,p) in enumerate(steps,1)]
alltext += ['Grok Imagine · 장면별 모션 프롬프트']+[f'{i}. {t}\n{common}\n\n{p}' for i,(_,tm,t,p) in enumerate(scenes,1)]
(site/'jupt-grok-prompts.txt').write_text('\n\n'.join(alltext)+'\n',encoding='utf-8-sig')
tiles=''.join(f'<a href="#shot-{int(n)}" class="still"><img loading="lazy" alt="{escape(t)} 시작 이미지" src="images/scene-{n}.webp"><span>{escape(t)}</span></a>' for n,_,t,_ in scenes)
html=f'''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#131411"><title>이혼했다며? · JUPT 프롬프트 자료실</title><meta name="description" content="JUPT 모두를 위한 AI. 과일 드라마의 캐릭터 시트, 시작 이미지, 여섯 장면의 Grok 프롬프트를 복사하세요."><link rel="stylesheet" href="style.css"><script src="library.js" defer></script>
<header><div class="wrap bar"><a class="brand" href="./">JUPT<span>모두를 위한 AI</span></a><nav aria-label="자료실"><a href="#workflow">제작 순서</a><a href="#scenes">장면별 자료</a></nav></div></header>
<main><section class="hero wrap"><div><p class="eyebrow">JUPT 프롬프트 자료실</p><h1>이혼했다며<span>?</span></h1><p class="intro">딸기가 문을 열자, 남편 옆에 복숭아가 있었다.<br>같은 얼굴로 여섯 장면을 잇는 Grok 과일극 제작 노트.</p><a class="primary" href="#step-1">첫 프롬프트 보기</a><a class="textlink" href="jupt-grok-prompts.txt" download>전체 TXT 받기</a></div><div class="film" aria-label="과일 드라마 장면 참조 이미지"><img src="images/scene-01.webp" alt="현관에서 두 사람을 발견한 딸기"><img src="images/scene-04.webp" alt="데이트 사진을 꺼내는 복숭아"></div></section>
<div class="paper"><div class="wrap layout"><aside><h2>제작 노트</h2><a href="#workflow">같은 채팅에서 만들기</a><a href="#scenes">장면별 모션 프롬프트</a><a href="#refs">참조 이미지</a></aside><div class="notes"><section id="workflow"><div class="sectionhead"><p class="eyebrow">Grok 채팅</p><h2>같은 채팅에서 만들기</h2></div><p class="lead">영상에서 보여드린 순서로 정리한 한국어 공유용 프롬프트입니다. 한 단계의 결과를 확인한 뒤 다음 문장을 복사하세요.</p>{cards}</section>
<section id="scenes"><div class="sectionhead"><p class="eyebrow">Grok Imagine</p><h2>장면별 모션 프롬프트</h2></div><p class="lead">한 장면씩 만들 때는 해당 시작 이미지를 첨부하고 제작용 영문 프롬프트를 붙여넣으세요. 공통 지시와 한국어 대사가 함께 복사됩니다.</p><div class="gallery">{tiles}</div>{scene_cards}</section>
<section id="refs"><div class="sectionhead"><h2>참조 이미지</h2></div><p class="lead">얼굴과 의상을 맞추는 캐릭터 시트, 여섯 장면의 시작 이미지입니다.</p><figure><img loading="lazy" src="images/character-sheet.webp" alt="딸기 아내, 바나나 남편, 복숭아의 캐릭터 시트"></figure><div class="downloads"><a href="images/character-sheet.webp" download>캐릭터 시트 저장</a> {''.join(f'<a href="images/scene-{n}.webp" download>{t} 이미지</a>' for n,_,t,_ in scenes)}</div></section></div></div></div></main><footer><div class="wrap bar"><b>JUPT</b><span>모두를 위한 AI</span></div></footer><div class="sr" role="status" id="status"></div></html>'''
(site/'index.html').write_text(html,encoding='utf8')
