import Link from 'next/link';
import Image from 'next/image';
import { Button } from '../ui/button';
import { LoginBtn } from '../auth/login-btn';

export function Header() {
  return (
    <header className='sticky top-0 z-50 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur'>
      <div className='container mx-auto max-w-6xl px-6'>
        <div className='flex h-16 items-center justify-between gap-4'>
          <Link
            href='/'
            className='flex items-center gap-1 text-zinc-100'>
            <Image src='/icon.svg' alt='' width={28} height={28} className='h-7 w-7' />
            <span className='font-semibold'>ContextDrop</span>
          </Link>

          <div className='hidden md:flex items-center gap-6'>
            <a
              href='#features'
              className='text-sm text-zinc-400 hover:text-zinc-100 transition-colors'>
              Features
            </a>

            <a
              href='#how-it-works'
              className='text-sm text-zinc-400 hover:text-zinc-100 transition-colors'>
              How It Works
            </a>

            <a
              href='/demo'
              className='text-sm text-zinc-400 hover:text-zinc-100 transition-colors'>
              View Demo
            </a>
          </div>
          <LoginBtn>
            <Button
              size='sm'
              className='rounded-lg border border-zinc-700 bg-zinc-100 text-zinc-950 hover:bg-white'
              >
              Get Started
            </Button>
          </LoginBtn>
        </div>
      </div>
    </header>
  );
}
