"""Normalisation du wikitexte, partagée par l'extraction et la vérification des extraits."""
import re


def texte_brut(wikitexte):
    t = re.sub(r'<ref[^>]*/>', '', wikitexte)
    t = re.sub(r'<ref[^>]*>.*?</ref>', '', t, flags=re.S)
    t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    for _ in range(4):
        t = re.sub(r'\[\[(?:[^|\[\]]*\|)?([^\[\]]*)\]\]', r'\1', t)
    t = re.sub(r'\{\{convert\|([0-9.]+)\|([a-z]+)[^}]*\}\}', r'\1 \2', t)
    t = t.replace('&nbsp;', ' ').replace("'''", '').replace("''", '')
    t = t.replace('–', '-').replace('—', '-')
    return re.sub(r'\s+', ' ', t)


def norm(s):
    return re.sub(r'\s+', ' ', s.replace('–', '-').replace('—', '-').replace('’', "'")).strip()
