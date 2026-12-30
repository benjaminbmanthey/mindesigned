import {handleAccount} from '../../auth/account.mjs';
export function onRequest({request,env}){
  return handleAccount(request,env.ACCOUNTS,'https://mindesigned.com');
}
