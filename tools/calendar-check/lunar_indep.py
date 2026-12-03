import math,json,sys
PI=math.pi
def INT(x): return math.floor(x)
def jd_from_date(dd,mm,yy):  # Gregorian after 1582-10-15, else Julian
    a=INT((14-mm)/12); y=yy+4800-a; m=mm+12*a-3
    jd=dd+INT((153*m+2)/5)+365*y+INT(y/4)-INT(y/100)+INT(y/400)-32045
    if jd<2299161: jd=dd+INT((153*m+2)/5)+365*y+INT(y/4)-32083
    return jd
def jd_to_date(jd):
    if jd>2299160:
        a=jd+32044; b=INT((4*a+3)/146097); c=a-INT(b*146097/4)
    else: b=0; c=jd+32082
    d=INT((4*c+3)/1461); e=c-INT(1461*d/4); m=INT((5*e+2)/153)
    return (b*100+d-4800+INT(m/10), m+3-12*INT(m/10), e-INT((153*m+2)/5)+1)
def new_moon(k):
    T=k/1236.85;T2=T*T;T3=T2*T;dr=PI/180
    J=2415020.75933+29.53058868*k+0.0001178*T2-0.000000155*T3
    J+=0.00033*math.sin((166.56+132.87*T-0.009173*T2)*dr)
    M=359.2242+29.10535608*k-0.0000333*T2-0.00000347*T3
    Mp=306.0253+385.81691806*k+0.0107306*T2+0.00001236*T3
    F=21.2964+390.67050646*k-0.0016528*T2-0.00000239*T3
    s=lambda x: math.sin(x*dr)
    C=(0.1734-0.000393*T)*s(M)+0.0021*s(2*M)-0.4068*s(Mp)+0.0161*s(2*Mp)-0.0004*s(3*Mp)
    C+=0.0104*s(2*F)-0.0051*s(M+Mp)-0.0074*s(M-Mp)+0.0004*s(2*F+M)-0.0004*s(2*F-M)
    C+=-0.0006*s(2*F+Mp)+0.0010*s(2*F-Mp)+0.0005*s(2*Mp+M)
    dt=(0.001+0.000839*T+0.0002261*T2-0.00000845*T3-0.000000081*T*T3) if T<-11 else (-0.000278+0.000265*T+0.000262*T2)
    return J+C-dt
def sun_long(jdn):
    T=(jdn-2451545.0)/36525;T2=T*T;dr=PI/180
    M=357.52910+35999.05030*T-0.0001559*T2-0.00000048*T*T2
    L0=280.46645+36000.76983*T+0.0003032*T2
    DL=(1.914600-0.004817*T-0.000014*T2)*math.sin(dr*M)+(0.019993-0.000101*T)*math.sin(dr*2*M)+0.000290*math.sin(dr*3*M)
    L=(L0+DL)*dr; L-=2*PI*INT(L/(2*PI)); return L
def sl(day,tz): return INT(sun_long(day-0.5-tz/24)/PI*6)
def nm_day(k,tz): return INT(new_moon(k)+0.5+tz/24)
def month11(yy,tz):
    off=jd_from_date(31,12,yy)-2415021; k=INT(off/29.530588853)
    nm=nm_day(k,tz)
    if sl(nm,tz)>=9: nm=nm_day(k-1,tz)
    return nm
def leap_off(a11,tz):
    k=INT((a11-2415021.076998695)/29.530588853+0.5)
    i=1; arc=sl(nm_day(k+i,tz),tz)
    while True:
        last=arc; i+=1; arc=sl(nm_day(k+i,tz),tz)
        if not(arc!=last and i<14): break
    return i-1
def tet(yy,tz):
    a11=month11(yy-1,tz); b11=month11(yy,tz)
    k=INT(0.5+(a11-2415021.076998695)/29.530588853)
    idx=2
    if b11-a11>365 and leap_off(a11,tz)<=2: idx=3
    return nm_day(k+idx,tz)
if __name__=="__main__":
    lib=json.load(open(sys.argv[1]))  # {year: "yyyy-mm-dd"} lib tết
    res=[]
    for y,s in lib.items():
        y=int(y); yy,mm,dd=map(int,s.split("-"))
        L=jd_from_date(dd,mm,yy)         # lib string read as Julian-before-1582 (Hồ convention)
        Lg=None
        t7=tet(y,7); t8=tet(y,8)
        res.append((y,L,t7,t8))
    n=len(res)
    print("years",n,"lib==tz7",sum(r[1]==r[2] for r in res),"lib==tz8",sum(r[1]==r[3] for r in res),"tz7==tz8",sum(r[2]==r[3] for r in res))
    bad=[(r[0],r[1]-r[2]) for r in res if r[1]!=r[2]]
    print("lib!=tz7 (year,diffdays):",bad[:40])
    print("tz7!=tz8 sample:",[(r[0],jd_to_date(r[2]),jd_to_date(r[3])) for r in res if r[2]!=r[3]][:8])
