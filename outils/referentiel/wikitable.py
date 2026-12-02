import re
def clean(s):
    s=re.sub(r'<ref[^>]*/>','',s); s=re.sub(r'<ref[^>]*>.*?</ref>','',s,flags=re.S)
    s=re.sub(r'\{\{yes\|([^}|]*)[^}]*\}\}',r'oui (\1)',s,flags=re.I)
    s=re.sub(r'\{\{yes\}\}','oui',s,flags=re.I); s=re.sub(r'\{\{no\}\}','non',s,flags=re.I)
    s=re.sub(r'\{\{n/a\}\}','',s,flags=re.I)
    s=re.sub(r'\{\{convert\|([0-9.]+)\|([a-z]+)[^}]*\}\}',r'\1 \2',s)
    s=re.sub(r'\[\[(?:File|Image):[^\]]*\]\]','',s)
    s=re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]',r'\1',s)
    s=re.sub(r'<br\s*/?>',' ',s); s=re.sub(r'<[^>]+>','',s)
    s=s.replace('&nbsp;',' ').replace("'''","").replace("''","")
    return re.sub(r'\s+',' ',s).strip()
def split_cells(line):
    line=line[1:]
    parts=re.split(r'\|\||!!',line)
    out=[]
    for p in parts:
        attrs=''
        m=re.match(r'^([^|\[{]*=[^|\[{]*)\|(?!\|)(.*)$',p,flags=re.S)
        if m: attrs,p=m.group(1),m.group(2)
        rs=re.search(r'rowspan\s*=\s*"?(\d+)',attrs); cs=re.search(r'colspan\s*=\s*"?(\d+)',attrs)
        out.append((clean(p),int(rs.group(1)) if rs else 1,int(cs.group(1)) if cs else 1))
    return out
def tables(text):
    res=[]; 
    for m in re.finditer(r'^\{\|(.*?)^\|\}',text,flags=re.S|re.M):
        body=m.group(1); rows=[]; cur=None; pend={}
        for line in body.split('\n'):
            if line.startswith('|-'):
                if cur is not None: rows.append(cur)
                cur=[]
            elif line.startswith('|+'): continue
            elif line.startswith('|') or line.startswith('!'):
                if cur is None: cur=[]
                cur.extend(split_cells(line))
            elif cur and line.strip():
                c=cur[-1]; cur[-1]=(clean(c[0]+' '+line),c[1],c[2])
        if cur: rows.append(cur)
        # expand spans
        grid=[]; carry={}
        for r in rows:
            row=[]; col=0; it=iter(r)
            cells=list(r); i=0
            while i<len(cells) or col in carry:
                if col in carry:
                    v,n=carry[col]; row.append(v)
                    if n>1: carry[col]=(v,n-1)
                    else: del carry[col]
                    col+=1; continue
                v,rs,cs=cells[i]; i+=1
                for _ in range(cs):
                    row.append(v)
                    if rs>1: carry[col]=(v,rs-1)
                    col+=1
            if row: grid.append(row)
        res.append(grid)
    return res
