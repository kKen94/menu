import { BlockList } from 'node:net';

/**
 * The addresses of this machine: loopback, IPv4-mapped loopback, and the unspecified addresses, which connect to it
 * too. A BlockList matches every way of writing them (`0:0:0:0:0:0:0:1`, `::ffff:7f00:1`).
 */
export const LOCAL_ADDRESSES = new BlockList();
LOCAL_ADDRESSES.addSubnet('127.0.0.0', 8, 'ipv4');
LOCAL_ADDRESSES.addAddress('0.0.0.0', 'ipv4');
LOCAL_ADDRESSES.addAddress('::1', 'ipv6');
LOCAL_ADDRESSES.addAddress('::', 'ipv6');
LOCAL_ADDRESSES.addSubnet('::ffff:127.0.0.0', 104, 'ipv6');
