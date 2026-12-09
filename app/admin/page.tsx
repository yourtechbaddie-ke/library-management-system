'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import type { Book, Genre } from '../lib/types';
import { useAuth } from '../components/AuthProvider';

type Borrow = { id:number; status:string; requestedAt:string; user:{name:string;email:string}; book:Book };
type Booking = { id:number; startAt:string; endAt:string; status:string; purpose?:string|null; user:{name:string;email:string}; space:{name:string;location?:string|null} };
type Space = { id:number; name:string; capacity:number; location?:string|null };
type Tab = 'books'|'borrows'|'bookings'|'spaces'|'genres';
const statuses=['REQUESTED','APPROVED','REJECTED','BORROWED','RETURNED'];

export default function AdminPage() {
  const { user, loading } = useAuth();
  const [tab,setTab]=useState<Tab>('books');
  const [books,setBooks]=useState<Book[]>([]);
  const [genres,setGenres]=useState<Genre[]>([]);
  const [borrows,setBorrows]=useState<Borrow[]>([]);
  const [bookings,setBookings]=useState<Booking[]>([]);
  const [spaces,setSpaces]=useState<Space[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [editingId,setEditingId]=useState<number|null>(null);
  const [book,setBook]=useState({title:'',author:'',isbn:'',publishedYear:String(new Date().getFullYear()),copies:'1',genreId:''});
  const [space,setSpace]=useState({name:'',description:'',capacity:'1',location:''});
  const [genreName,setGenreName]=useState('');

  const load=useCallback(async()=>{
    if(user?.role!=='LIBRARIAN')return;
    setBusy(true);setError('');
    try{
      const [b,g,r,k,s]=await Promise.all([
        apiFetch<{data:Book[]}>('/books?limit=100'),
        apiFetch<Genre[]>('/genres'),
        apiFetch<Borrow[]>('/borrow-requests'),
        apiFetch<Booking[]>('/bookings'),
        apiFetch<Space[]>('/spaces'),
      ]);
      setBooks(b.data||[]);setGenres(g);setBorrows(r);setBookings(k);setSpaces(s);
      setBook(current=>({...current,genreId:current.genreId||String(g[0]?.id||'')}));
    }catch(e){setError(e instanceof Error?e.message:'Could not load library operations.');}
    finally{setBusy(false);}
  },[user]);

  useEffect(()=>{void load();},[load]);

  async function saveBook(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    const payload={...book,publishedYear:Number(book.publishedYear),copies:Number(book.copies),genreId:Number(book.genreId)};
    try{
      if(editingId){await apiFetch(\`/books/\${editingId}\`,{method:'PATCH',body:JSON.stringify(payload)});setNotice('Book record updated.');}
      else{await apiFetch('/books',{method:'POST',body:JSON.stringify(payload)});setNotice('Book added to the collection.');}
      setEditingId(null);setBook({title:'',author:'',isbn:'',publishedYear:String(new Date().getFullYear()),copies:'1',genreId:String(genres[0]?.id||'')});
      await load();
    }catch(e){setError(e instanceof Error?e.message:'Could not save book.');}
    finally{setBusy(false);}
  }

  async function deleteBook(item:Book){
    if(!window.confirm(\`Remove “\${item.title}” from the catalogue?\`))return;
    setBusy(true);setError('');
    try{await apiFetch(\`/books/\${item.id}\`,{method:'DELETE'});setNotice('Book removed.');await load();}
    catch(e){setError(e instanceof Error?e.message:'Could not remove book. It may have related borrowing records.');}
    finally{setBusy(false);}
  }

  async function updateBorrow(id:number,status:string){
    setBusy(true);setError('');
    try{await apiFetch(\`/borrow-requests/\${id}\`,{method:'PATCH',body:JSON.stringify({status})});setNotice(\`Borrow request #\${id} updated.\`);await load();}
    catch(e){setError(e instanceof Error?e.message:'Could not update request.');}
    finally{setBusy(false);}
  }

  async function createSpace(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{await apiFetch('/spaces',{method:'POST',body:JSON.stringify({...space,capacity:Number(space.capacity)})});setSpace({name:'',description:'',capacity:'1',location:''});setNotice('Study space created.');await load();}
    catch(e){setError(e instanceof Error?e.message:'Could not create space.');}
    finally{setBusy(false);}
  }

  async function createGenre(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{await apiFetch('/genres',{method:'POST',body:JSON.stringify({name:genreName})});setGenreName('');setNotice('Genre created.');await load();}
    catch(e){setError(e instanceof Error?e.message:'Could not create genre.');}
    finally{setBusy(false);}
  }

  if(loading)return <p className="muted-small">Checking librarian access…</p>;
  if(!user)return <div className="panel"><span className="eyebrow">LIBRARIAN ACCESS</span><h1 className="page-heading">Library operations.</h1><p>Sign in with an approved librarian account to manage the collection and member activity.</p><Link className="button button-gold" href="/login">Sign in</Link></div>;
  if(user.role!=='LIBRARIAN')return <div className="error-state"><strong>Access restricted.</strong><p>This workspace is available to librarian accounts only.</p><Link href="/" className="back-link">Return to the catalogue</Link></div>;

  return <section>
    <span className="eyebrow">LIBRARIAN WORKSPACE</span><h1 className="page-heading">Library operations.</h1>
    <p className="section-subtitle">Manage catalogue records, borrowing activity, spaces and reservations.</p>
    <div className="stats-row" style={{marginTop:22}}>
      <article className="stat-card"><small>CATALOGUE TITLES</small><strong>{books.length}</strong><span>Records in the collection</span></article>
      <article className="stat-card"><small>BORROW REQUESTS</small><strong>{borrows.length}</strong><span>Member loan activity</span></article>
      <article className="stat-card"><small>SPACE BOOKINGS</small><strong>{bookings.length}</strong><span>Study-space reservations</span></article>
    </div>
    {error?<div className="error-state" role="alert">{error}</div>:null}
    {notice?<div className="panel" role="status">{notice}</div>:null}
    <div className="admin-tabs" role="tablist" aria-label="Librarian sections">
      {(['books','borrows','bookings','spaces','genres'] as Tab[]).map(item=><button key={item} role="tab" aria-selected={tab===item} className={tab===item?'admin-tab active':'admin-tab'} onClick={()=>setTab(item)}>{item==='borrows'?'Borrow requests':item[0].toUpperCase()+item.slice(1)}</button>)}
      <button className="button button-quiet" style={{marginLeft:'auto'}} disabled={busy} onClick={()=>void load()}>{busy?'Refreshing…':'Refresh'}</button>
    </div>

    {tab==='books'?<>
      <form className="admin-form" onSubmit={saveBook}>
        <span className="eyebrow">{editingId?'EDIT CATALOGUE RECORD':'ADD A NEW TITLE'}</span>
        <div className="admin-form-grid">
          <label>Book title<input required maxLength={255} value={book.title} onChange={e=>setBook({...book,title:e.target.value})}/></label>
          <label>Author<input required maxLength={255} value={book.author} onChange={e=>setBook({...book,author:e.target.value})}/></label>
          <label>ISBN<input required value={book.isbn} onChange={e=>setBook({...book,isbn:e.target.value})}/></label>
          <label>Genre<select required value={book.genreId} onChange={e=>setBook({...book,genreId:e.target.value})}><option value="">Select genre</option>{genres.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>Publication year<input type="number" min="0" max="2100" required value={book.publishedYear} onChange={e=>setBook({...book,publishedYear:e.target.value})}/></label>
          <label>Copies<input type="number" min="0" required value={book.copies} onChange={e=>setBook({...book,copies:e.target.value})}/></label>
        </div>
        <div className="inline-actions"><button className="button button-gold" disabled={busy||!genres.length}>{busy?'Saving…':editingId?'Save changes':'Add book'}</button>{editingId?<button type="button" className="button button-quiet" onClick={()=>{setEditingId(null);setBook({title:'',author:'',isbn:'',publishedYear:String(new Date().getFullYear()),copies:'1',genreId:String(genres[0]?.id||'')});}}>Cancel edit</button>:null}</div>
      </form>
      <div className="catalogue-toolbar"><div><span className="eyebrow">CURRENT RECORDS</span><h2 className="section-title">Catalogue management</h2></div><span className="muted-small">{books.length} titles</span></div>
      <div className="table-wrap"><table className="admin-table"><thead><tr><th>Title</th><th>Author</th><th>Genre</th><th>Copies</th><th>Actions</th></tr></thead><tbody>
        {books.map(item=><tr key={item.id}><td>{item.title}</td><td>{item.author}</td><td>{item.genre?.name||'—'}</td><td>{item.copies}</td><td><div className="inline-actions"><button className="button button-quiet" onClick={()=>{setEditingId(item.id);setBook({title:item.title,author:item.author,isbn:item.isbn,publishedYear:String(item.publishedYear),copies:String(item.copies),genreId:String(item.genreId)});window.scrollTo({top:0,behavior:'smooth'});}}>Edit</button><button className="button button-danger" onClick={()=>void deleteBook(item)}>Delete</button></div></td></tr>)}
      </tbody></table></div>
    </>:null}

    {tab==='borrows'?<><span className="eyebrow">MEMBER LOANS</span><h2 className="section-title">Borrow requests</h2><div className="table-wrap"><table className="admin-table"><thead><tr><th>Member</th><th>Book</th><th>Requested</th><th>Status</th><th>Update</th></tr></thead><tbody>{borrows.map(item=><tr key={item.id}><td>{item.user.name}<br/><small>{item.user.email}</small></td><td>{item.book.title}</td><td>{new Date(item.requestedAt).toLocaleDateString()}</td><td><span className={\`status-pill \${item.status.toLowerCase()}\`}>{item.status}</span></td><td><select className="filter-select" value={item.status} disabled={busy} onChange={e=>void updateBorrow(item.id,e.target.value)}>{statuses.map(status=><option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table>{!borrows.length?<div className="empty-state">No borrow requests have been submitted.</div>:null}</div></>:null}

    {tab==='bookings'?<><span className="eyebrow">SPACE RESERVATIONS</span><h2 className="section-title">All bookings</h2><div className="data-list" style={{marginTop:17}}>{bookings.map(item=><article className="data-row" key={item.id}><div><strong>{item.space.name} · {item.user.name}</strong><small>{item.user.email}</small><small>{new Date(item.startAt).toLocaleString()} – {new Date(item.endAt).toLocaleString()}</small><small>{item.purpose||'Study session'}</small></div><span className="status-pill">{item.status}</span></article>)}{!bookings.length?<div className="empty-state">No bookings have been made.</div>:null}</div></>:null}

    {tab==='spaces'?<><form className="admin-form" onSubmit={createSpace}><span className="eyebrow">ADD A STUDY SPACE</span><div className="admin-form-grid"><label>Space name<input required maxLength={100} value={space.name} onChange={e=>setSpace({...space,name:e.target.value})}/></label><label>Capacity<input type="number" min="1" required value={space.capacity} onChange={e=>setSpace({...space,capacity:e.target.value})}/></label><label>Location<input maxLength={160} value={space.location} onChange={e=>setSpace({...space,location:e.target.value})}/></label><label>Description<input maxLength={500} value={space.description} onChange={e=>setSpace({...space,description:e.target.value})}/></label></div><button className="button button-gold" disabled={busy}>Create space</button></form><div className="space-grid" style={{marginTop:18}}>{spaces.map(item=><article className="space-card" key={item.id}><h3>{item.name}</h3><p>{item.location||'Library'} · {item.capacity} seats</p><span className="status-pill">ACTIVE</span></article>)}</div></>:null}

    {tab==='genres'?<><form className="admin-form" onSubmit={createGenre}><span className="eyebrow">CREATE A GENRE</span><label>Genre name<input required maxLength={100} value={genreName} onChange={e=>setGenreName(e.target.value)}/></label><button className="button button-gold" disabled={busy}>Add genre</button></form><div className="space-grid" style={{marginTop:18}}>{genres.map(item=><article className="space-card" key={item.id}><h3>{item.name}</h3><p>{item.description||'Library genre'}</p></article>)}</div></>:null}
  </section>;
}