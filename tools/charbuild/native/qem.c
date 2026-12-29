/* Weighted quadric edge-collapse decimation for the character builder.

   Garland-Heckbert quadrics with a priority queue, plus what characters need:
   - a weight per vertex (error is multiplied by it): faces, hands and joints keep more triangles;
   - locked vertices never move (seams, mouth line);
   - a small edge-length term so flat areas still get even triangles that bend well when skinned;
   - link-condition and normal-flip checks so the surface stays manifold.
   Build: cc -O2 -shared -fPIC qem.c -o libqem.so -lm  (qem.py does this on first use). */
#include <stdlib.h>
#include <string.h>
#include <math.h>

typedef struct { int *a; int n, cap; } IVec;
static void iv_push(IVec *v, int x) { if (v->n == v->cap) { v->cap = v->cap ? v->cap * 2 : 8; v->a = (int *)realloc(v->a, v->cap * sizeof(int)); } v->a[v->n++] = x; }

typedef struct { double cost; int u, v; int su, sv; int tries; double p[3]; } Cand;
static Cand *heap; static int hn, hcap;
static void hpush(Cand c) {
  if (hn == hcap) { hcap = hcap ? hcap * 2 : 1024; heap = (Cand *)realloc(heap, hcap * sizeof(Cand)); }
  int i = hn++; heap[i] = c;
  while (i > 0) { int p = (i - 1) / 2; if (heap[p].cost <= heap[i].cost) break; Cand t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; }
}
static Cand hpop(void) {
  Cand top = heap[0]; heap[0] = heap[--hn]; int i = 0;
  for (;;) { int l = 2 * i + 1, r = l + 1, m = i;
    if (l < hn && heap[l].cost < heap[m].cost) m = l;
    if (r < hn && heap[r].cost < heap[m].cost) m = r;
    if (m == i) break; Cand t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; }
  return top;
}

static int nv, nt; static double *P, *Q, *W, *A; static unsigned char *L, *dead; static int *T; static unsigned char *tdead; static IVec *vt; static int *stamp; static double KLEN;
static int *mark; static int markid; int qem_rej[7];
/* shape limits, relaxed in steps when the queue runs dry above the target: the longest edge a new triangle may have,
   how far a face normal may turn in one collapse (cosine) and the thinnest triangle allowed */
static double LMAX2 = 1e30, FLIPDOT = 0.3, SLIVER = 0.04, LFAC = 3.0;
void qem_shape(double lfac) { LFAC = lfac; }   /* longest new edge in even-triangle edges at the target count; 0: no limit */

static void qplane(double *q, double a, double b, double c, double d, double w) {
  q[0] += w*a*a; q[1] += w*a*b; q[2] += w*a*c; q[3] += w*a*d; q[4] += w*b*b; q[5] += w*b*c; q[6] += w*b*d; q[7] += w*c*c; q[8] += w*c*d; q[9] += w*d*d;
}
static double qeval(const double *q, const double *p) {
  double x = p[0], y = p[1], z = p[2];
  return q[0]*x*x + 2*q[1]*x*y + 2*q[2]*x*z + 2*q[3]*x + q[4]*y*y + 2*q[5]*y*z + 2*q[6]*y + q[7]*z*z + 2*q[8]*z + q[9];
}
static void tnormal(int a, int b, int c, const double *pa, const double *pb, const double *pc, double *n) {
  (void)a; (void)b; (void)c;
  double e1[3] = {pb[0]-pa[0], pb[1]-pa[1], pb[2]-pa[2]}, e2[3] = {pc[0]-pa[0], pc[1]-pa[1], pc[2]-pa[2]};
  n[0] = e1[1]*e2[2]-e1[2]*e2[1]; n[1] = e1[2]*e2[0]-e1[0]*e2[2]; n[2] = e1[0]*e2[1]-e1[1]*e2[0];
}
static double len3(const double *n) { return sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]); }

/* best position for collapsing u,v and its cost */
static int evaluate(int u, int v, Cand *c) {
  if (L[u] && L[v]) return 0;
  double q[10]; for (int i = 0; i < 10; i++) q[i] = Q[u*10+i] + Q[v*10+i];
  double *pu = P + 3*u, *pv = P + 3*v, best[3]; double e;
  if (L[u]) { memcpy(best, pu, sizeof best); e = qeval(q, best); }
  else if (L[v]) { memcpy(best, pv, sizeof best); e = qeval(q, best); }
  else {
    double a = q[0], b = q[1], cc = q[2], d = q[4], ee = q[5], f = q[7];
    double det = a*(d*f-ee*ee) - b*(b*f-ee*cc) + cc*(b*ee-d*cc);
    double scale = fabs(a)+fabs(d)+fabs(f); int ok = 0;
    if (fabs(det) > 1e-12 * scale*scale*scale && scale > 0) {
      double r0 = -q[3], r1 = -q[6], r2 = -q[8];
      double x = (r0*(d*f-ee*ee) - b*(r1*f-ee*r2) + cc*(r1*ee-d*r2)) / det;
      double y = (a*(r1*f-ee*r2) - r0*(b*f-ee*cc) + cc*(b*r2-r1*cc)) / det;
      double z = (a*(d*r2-r1*ee) - b*(b*r2-r1*cc) + r0*(b*ee-d*cc)) / det;
      double m[3] = {(pu[0]+pv[0])*.5, (pu[1]+pv[1])*.5, (pu[2]+pv[2])*.5};
      double dx = x-m[0], dy = y-m[1], dz = z-m[2], el = (pu[0]-pv[0])*(pu[0]-pv[0])+(pu[1]-pv[1])*(pu[1]-pv[1])+(pu[2]-pv[2])*(pu[2]-pv[2]);
      if (dx*dx+dy*dy+dz*dz < 0.36*el) { best[0] = x; best[1] = y; best[2] = z; e = qeval(q, best); ok = 1; }
    }
    if (!ok) {
      double m[3] = {(pu[0]+pv[0])*.5, (pu[1]+pv[1])*.5, (pu[2]+pv[2])*.5};
      double e1 = qeval(q, pu), e2 = qeval(q, pv), e3 = qeval(q, m);
      if (e3 <= e1 && e3 <= e2) { memcpy(best, m, sizeof best); e = e3; }
      else if (e1 <= e2) { memcpy(best, pu, sizeof best); e = e1; }
      else { memcpy(best, pv, sizeof best); e = e2; }
    }
  }
  if (e < 0) e = 0;
  double el = (pu[0]-pv[0])*(pu[0]-pv[0])+(pu[1]-pv[1])*(pu[1]-pv[1])+(pu[2]-pv[2])*(pu[2]-pv[2]);
  double w = W[u] > W[v] ? W[u] : W[v];
  c->cost = (e/(A[u]+A[v]+1e-30) + KLEN*el) * w; c->u = u; c->v = v; c->su = stamp[u]; c->sv = stamp[v]; c->tries = 0; memcpy(c->p, best, sizeof best);
  return 1;
}

static void push_edge(int u, int v) { Cand c; if (evaluate(u, v, &c)) hpush(c); }

/* neighbours of u through live triangles, marked with the current mark id */
static void mark_ring(int u, int id) {
  IVec *l = &vt[u];
  for (int k = 0; k < l->n; k++) { int t = l->a[k]; if (tdead[t]) continue; for (int j = 0; j < 3; j++) { int w = T[3*t+j]; if (w != u) mark[w] = id; } }
}

static int can_collapse(int u, int v, const double *p) {
  /* link condition: common neighbours must be exactly the opposite vertices of the shared triangles */
  int shared = 0, opp[4], no = 0;
  IVec *lu = &vt[u];
  for (int k = 0; k < lu->n; k++) { int t = lu->a[k]; if (tdead[t]) continue; int *tv = T + 3*t;
    if (tv[0] == v || tv[1] == v || tv[2] == v) { shared++; for (int j = 0; j < 3; j++) if (tv[j] != u && tv[j] != v && no < 4) opp[no++] = tv[j]; } }
  if (shared != 2) { qem_rej[0]++; return 0; } /* boundary edges or non-manifold: keep */
  markid++; mark_ring(u, markid); int id1 = markid;
  int common = 0; IVec *lv = &vt[v];
  markid++;
  for (int k = 0; k < lv->n; k++) { int t = lv->a[k]; if (tdead[t]) continue; for (int j = 0; j < 3; j++) { int w = T[3*t+j]; if (w == u || w == v) continue; if (mark[w] == id1) { mark[w] = markid; common++; } } }
  if (common != no) { qem_rej[1]++; return 0; }
  /* no flips, no slivers */
  for (int s = 0; s < 2; s++) {
    int a = s ? v : u, other = s ? u : v; IVec *l = &vt[a];
    for (int k = 0; k < l->n; k++) { int t = l->a[k]; if (tdead[t]) continue; int *tv = T + 3*t;
      if (tv[0] == other || tv[1] == other || tv[2] == other) continue;
      double po[3][3], pn[3][3];
      for (int j = 0; j < 3; j++) { memcpy(po[j], P + 3*tv[j], 3*sizeof(double)); if (tv[j] == a) memcpy(pn[j], p, 3*sizeof(double)); else memcpy(pn[j], P + 3*tv[j], 3*sizeof(double)); }
      double n0[3], n1[3]; tnormal(0, 0, 0, po[0], po[1], po[2], n0); tnormal(0, 0, 0, pn[0], pn[1], pn[2], n1);
      double l0 = len3(n0), l1 = len3(n1); if (l1 < 1e-20) { qem_rej[2]++; return 0; }
      if ((n0[0]*n1[0]+n0[1]*n1[1]+n0[2]*n1[2]) < FLIPDOT * l0 * l1) { qem_rej[3]++; return 0; }
      /* shape: area against the longest edge squared */
      double m = 0; for (int j = 0; j < 3; j++) { double *x = pn[j], *y = pn[(j+1)%3]; double d = (x[0]-y[0])*(x[0]-y[0])+(x[1]-y[1])*(x[1]-y[1])+(x[2]-y[2])*(x[2]-y[2]); if (d > m) m = d; }
      double m0 = 0; for (int j = 0; j < 3; j++) { double *x = po[j], *y = po[(j+1)%3]; double d = (x[0]-y[0])*(x[0]-y[0])+(x[1]-y[1])*(x[1]-y[1])+(x[2]-y[2])*(x[2]-y[2]); if (d > m0) m0 = d; }
      double qn = l1/m, qo = l0/(m0+1e-30); if (qn < SLIVER && qn < 0.5*qo) { qem_rej[4]++; return 0; }
      if (m > LMAX2 && m > m0) { qem_rej[5]++; return 0; }
    }
  }
  return 1;
}

static void collapse(int u, int v, const double *p) {
  /* v goes into u */
  for (int i = 0; i < 10; i++) Q[u*10+i] += Q[v*10+i];
  A[u] += A[v];
  memcpy(P + 3*u, p, 3*sizeof(double));
  if (W[v] > W[u]) W[u] = W[v];
  IVec *lv = &vt[v];
  for (int k = 0; k < lv->n; k++) { int t = lv->a[k]; if (tdead[t]) continue; int *tv = T + 3*t;
    if (tv[0] == u || tv[1] == u || tv[2] == u) { tdead[t] = 1; continue; }
    for (int j = 0; j < 3; j++) if (tv[j] == v) tv[j] = u;
    iv_push(&vt[u], t); }
  dead[v] = 1; free(lv->a); lv->a = 0; lv->n = lv->cap = 0;
  stamp[u]++; stamp[v]++;
  /* compact u's list */
  IVec *lu = &vt[u]; int m = 0; for (int k = 0; k < lu->n; k++) if (!tdead[lu->a[k]]) lu->a[m++] = lu->a[k]; lu->n = m;
  markid++; mark_ring(u, markid);
  for (int k = 0; k < lu->n; k++) { int *tv = T + 3*lu->a[k]; for (int j = 0; j < 3; j++) { int w = tv[j]; if (w != u && mark[w] == markid) { mark[w] = 0; push_edge(u, w); } } }
}

/* returns number of output triangles; out arrays must hold nv*3, nt*3, nv */
int qem_simplify(int nv_, const double *V, int nt_, const int *Tin, const double *Win, const unsigned char *Lin,
                 int target, double klen, double *outV, int *outT, int *outMap, int *outNV) {
  nv = nv_; nt = nt_; KLEN = klen;
  P = (double *)malloc(sizeof(double)*3*nv); memcpy(P, V, sizeof(double)*3*nv);
  Q = (double *)calloc(10*(size_t)nv, sizeof(double)); W = (double *)malloc(sizeof(double)*nv); memcpy(W, Win, sizeof(double)*nv); A = (double *)calloc(nv, sizeof(double));
  L = (unsigned char *)malloc(nv); memcpy(L, Lin, nv); dead = (unsigned char *)calloc(nv, 1);
  T = (int *)malloc(sizeof(int)*3*nt); memcpy(T, Tin, sizeof(int)*3*nt); tdead = (unsigned char *)calloc(nt, 1);
  vt = (IVec *)calloc(nv, sizeof(IVec)); stamp = (int *)calloc(nv, sizeof(int)); mark = (int *)calloc(nv, sizeof(int)); markid = 0;
  hn = 0;
  for (int t = 0; t < nt; t++) {
    int *tv = T + 3*t; double n[3]; tnormal(0, 0, 0, P+3*tv[0], P+3*tv[1], P+3*tv[2], n); double l = len3(n);
    if (l < 1e-30) { tdead[t] = 1; continue; }
    double a = n[0]/l, b = n[1]/l, c = n[2]/l, d = -(a*P[3*tv[0]] + b*P[3*tv[0]+1] + c*P[3*tv[0]+2]);
    double area = l*.5;
    for (int j = 0; j < 3; j++) { qplane(Q + 10*tv[j], a, b, c, d, area); A[tv[j]] += area/3; iv_push(&vt[tv[j]], t); }
  }
  /* boundary edges get a perpendicular plane so open rims hold their shape */
  for (int t = 0; t < nt; t++) { if (tdead[t]) continue; int *tv = T + 3*t;
    for (int j = 0; j < 3; j++) { int a = tv[j], b = tv[(j+1)%3]; int cnt = 0; IVec *l = &vt[a];
      for (int k = 0; k < l->n; k++) { int s = l->a[k]; if (tdead[s]) continue; int *sv = T + 3*s; if (sv[0] == b || sv[1] == b || sv[2] == b) cnt++; }
      if (cnt == 1) { double n[3]; tnormal(0, 0, 0, P+3*tv[0], P+3*tv[1], P+3*tv[2], n); double e[3] = {P[3*b]-P[3*a], P[3*b+1]-P[3*a+1], P[3*b+2]-P[3*a+2]};
        double m[3] = {e[1]*n[2]-e[2]*n[1], e[2]*n[0]-e[0]*n[2], e[0]*n[1]-e[1]*n[0]}; double lm = len3(m); if (lm < 1e-30) continue;
        double a2 = m[0]/lm, b2 = m[1]/lm, c2 = m[2]/lm, d2 = -(a2*P[3*a]+b2*P[3*a+1]+c2*P[3*a+2]); double w = len3(e)*len3(e)*1000.;
        qplane(Q + 10*a, a2, b2, c2, d2, w); qplane(Q + 10*b, a2, b2, c2, d2, w); } } }
  for (int t = 0; t < nt; t++) { if (tdead[t]) continue; int *tv = T + 3*t;
    for (int j = 0; j < 3; j++) { int a = tv[j], b = tv[(j+1)%3]; if (a < b) push_edge(a, b); } }
  int alive = 0; double atot = 0; for (int t = 0; t < nt; t++) { alive += !tdead[t];
    if (!tdead[t]) { double n[3]; int *tv = T + 3*t; tnormal(0, 0, 0, P+3*tv[0], P+3*tv[1], P+3*tv[2], n); atot += .5*len3(n); } }
  /* the edge of an even triangle at the target count; no new edge longer than 3 of those */
  double ideal2 = 4.0*atot/(target > 1 ? target : 1)/sqrt(3.0); LMAX2 = LFAC > 0 ? LFAC*LFAC*ideal2 : 1e30; FLIPDOT = 0.55; SLIVER = 0.12;
  for (int stage = 0; ; stage++) {
  while (alive > target && hn > 0) {
    Cand c = hpop();
    if (dead[c.u] || dead[c.v] || c.su != stamp[c.u] || c.sv != stamp[c.v]) continue;
    if (!can_collapse(c.u, c.v, c.p)) { if (c.tries < 3) { c.tries++; c.cost = c.cost*1.5 + 1e-12; hpush(c); } continue; }
    int before = 0; IVec *l = &vt[c.u]; for (int k = 0; k < l->n; k++) { int t = l->a[k]; if (tdead[t]) continue; int *tv = T + 3*t; if (tv[0] == c.v || tv[1] == c.v || tv[2] == c.v) before++; }
    if (L[c.v] && !L[c.u]) collapse(c.v, c.u, c.p); else collapse(c.u, c.v, c.p);
    alive -= before;
  }
  if (alive <= target || stage >= 4) break;
  /* ran dry above the target: relax the shape limits and queue every live edge again */
  LMAX2 *= 2.25; FLIPDOT -= 0.08; SLIVER *= 0.55; if (stage == 3) { LMAX2 = 1e30; FLIPDOT = 0.3; SLIVER = 0.04; }
  for (int t = 0; t < nt; t++) { if (tdead[t]) continue; int *tv = T + 3*t;
    for (int j = 0; j < 3; j++) { int a = tv[j], b = tv[(j+1)%3]; if (a < b) push_edge(a, b); } }
  }
  int *remap = (int *)malloc(sizeof(int)*nv); int k = 0;
  for (int i = 0; i < nv; i++) { remap[i] = -1; }
  int m = 0;
  for (int t = 0; t < nt; t++) { if (tdead[t]) continue; int *tv = T + 3*t;
    for (int j = 0; j < 3; j++) { int a = tv[j]; if (remap[a] < 0) { remap[a] = k; memcpy(outV + 3*k, P + 3*a, 3*sizeof(double)); outMap[k] = a; k++; } outT[3*m+j] = remap[a]; }
    m++; }
  *outNV = k;
  for (int i = 0; i < nv; i++) free(vt[i].a);
  free(vt); free(P); free(Q); free(W); free(A); free(L); free(dead); free(T); free(tdead); free(stamp); free(mark); free(remap); free(heap); heap = 0; hcap = 0; hn = 0;
  return m;
}
