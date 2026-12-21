import {redirect} from 'next/navigation';
import {axcelUser} from '@/lib/axcel/access';
export default async function AxcelHome(){await axcelUser();redirect('/axcel/actions');}
